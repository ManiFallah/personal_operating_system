import { Router, type Router as ExpressRouter } from 'express';
import { subscribe } from '../../services/realtime.js';
import { actorId, validateSession } from '../../services/accounts.js';
export const eventsRouter: ExpressRouter = Router();
eventsRouter.get('/', (request, response) => {
  response.status(200).set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  response.flushHeaders();
  response.write('retry: 3000\nevent: ready\ndata: {}\n\n');
  subscribe(request.session.userId!, actorId(request), request.sessionID, response);
  let checking = false;
  const heartbeat = setInterval(async () => {
    if (checking || response.destroyed) return;
    checking = true;
    try {
      await new Promise<void>((resolve, reject) => request.session.reload(error => error ? reject(error) : resolve()));
      const user = await validateSession(request);
      if (!user || (user.mustChangePassword && !request.session.originalUserId)) { response.end(); return; }
      response.write(': heartbeat\n\n');
    } catch { response.end(); } finally { checking = false; }
  }, 15000);
  heartbeat.unref();
  response.on('close', () => clearInterval(heartbeat));
});
