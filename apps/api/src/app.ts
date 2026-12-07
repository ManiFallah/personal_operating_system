import express, { type Express } from 'express';
import helmet from 'helmet';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { Pool } from 'pg';
import { env } from './config/env.js';
import { errorHandler, HttpError } from './middleware/error-handler.js';
import { requestLogger } from './middleware/request-logger.js';
import { protectMutation } from './middleware/auth.js';
import { apiRouter } from './routes/index.js';
const PgStore = connectPgSimple(session);
export const sessionPool = new Pool({ connectionString: env.DATABASE_URL });
export const sessionStore = new PgStore({ pool: sessionPool, tableName: 'session', pruneSessionInterval: 900 });
export const createApp = (): Express => {
  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use(helmet());
  app.use(express.json({ limit: '64kb' }));
  app.use(requestLogger);
  app.get('/health', (_request, response) => response.json({ status: 'ok' }));
  app.use('/api/v1', session({ name: 'personal-os.sid', secret: env.SESSION_SECRET, store: sessionStore, resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 } }));
  app.use('/api/v1', (_request, response, next) => { response.set('Cache-Control', 'no-store'); next(); }, protectMutation, apiRouter);
  app.use((_request, _response, next) => next(new HttpError(404, 'NOT_FOUND', 'Route not found.')));
  app.use(errorHandler);
  return app;
};
