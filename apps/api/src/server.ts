import { createApp, sessionPool, sessionStore } from './app.js';
import { env } from './config/env.js';
import { db } from './config/database.js';
import { closeAllStreams } from './services/realtime.js';
const server = createApp().listen(env.PORT, () => console.log('Personal OS API listening on port ' + env.PORT));
// End long-lived event responses before closing the HTTP server.
const shutdown = (): void => { closeAllStreams(); server.close(() => { sessionStore.close(); void Promise.all([sessionPool.end(), db.$disconnect()]).finally(() => process.exit(0)); }); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
