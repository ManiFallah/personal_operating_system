import type { RequestHandler } from 'express';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { allowedWebOrigins } from '../config/env.js';
import { HttpError } from './error-handler.js';
import { validateSession } from '../services/accounts.js';

export const requireAuth: RequestHandler = async (request, response, next) => {
  const user = await validateSession(request);
  if (!user) {
    request.session.destroy(() => {});
    next(new HttpError(401, 'UNAUTHORIZED', 'Sign in to continue.')); return;
  }
  request.session.role = user.role as 'owner' | 'editor';
  response.locals.account = user;
  next();
};
export const requireOwner: RequestHandler = (request, _response, next) => {
  if (request.session.role !== 'owner' || request.session.originalUserId) {
    next(new HttpError(403, 'FORBIDDEN', 'Owner access is required.')); return;
  }
  next();
};
export const requirePasswordChanged: RequestHandler = (request, response, next) => {
  if (!request.session.originalUserId && response.locals.account?.mustChangePassword) {
    next(new HttpError(403, 'MUST_CHANGE_PASSWORD', 'Change your temporary password before continuing.')); return;
  }
  next();
};
export const getCsrfToken = (): string => randomBytes(32).toString('hex');
export const protectMutation: RequestHandler = (request, _response, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) { next(); return; }
  if (!allowedWebOrigins.has(request.get('origin') ?? '')) { next(new HttpError(403, 'INVALID_ORIGIN', 'Request origin is not allowed.')); return; }
  const supplied = request.get('x-csrf-token'), stored = request.session.csrfToken;
  if (!supplied || !stored || Buffer.byteLength(supplied) !== Buffer.byteLength(stored) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(stored))) {
    next(new HttpError(403, 'INVALID_CSRF', 'Retry the request.')); return;
  }
  next();
};
