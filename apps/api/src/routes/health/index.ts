import { Router, type Router as ExpressRouter } from 'express';
import { db } from '../../config/database.js';
export const healthRouter: ExpressRouter = Router();
healthRouter.get('/', async (_request, response) => {
  try { await db.$queryRaw`SELECT 1`; response.json({ status: 'ok', database: 'connected', service: 'personal-life-os-api' }); }
  catch { response.status(503).json({ status: 'unavailable', database: 'disconnected' }); }
});
