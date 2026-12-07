import { Router, type Router as ExpressRouter } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../../config/database.js';
import { env } from '../../config/env.js';
import { getCsrfToken, requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error-handler.js';
import { hashPassword, verifyPassword } from '../../services/password.js';
import { publicUser, audit, revokeSessions } from '../../services/accounts.js';
import { closeSessionStreams, closeUserStreams, publishToUser } from '../../services/realtime.js';
export const authRouter: ExpressRouter = Router();
const loginSchema = z.object({ email: z.string().trim().email().max(254).transform(value => value.toLowerCase()), password: z.string().min(1).max(256) });
const passwordSchema = z.object({ currentPassword: z.string().min(1).max(256).optional(), newPassword: z.string().min(12).max(256) });
authRouter.get('/csrf', (request, response) => { request.session.csrfToken ??= getCsrfToken(); response.json({ csrfToken: request.session.csrfToken }); });
authRouter.get('/me', requireAuth, (request, response) => response.json(publicUser(response.locals.account, Boolean(request.session.originalUserId))));
authRouter.post('/login', rateLimit({ windowMs: 15*60*1000, limit: 10, standardHeaders:'draft-7', legacyHeaders:false, message:{error:'RATE_LIMITED',message:'Too many attempts. Try again in 15 minutes.'} }), async (request, response) => {
  const input = loginSchema.parse(request.body);
  const user = await db.user.findUnique({ where:{email:input.email} });
  const valid = await verifyPassword(input.password, user?.passwordHash ?? ('0'.repeat(32)+':'+'0'.repeat(128)));
  if (!user || !valid || user.status !== 'active') throw new HttpError(401,'INVALID_CREDENTIALS','Email or password is incorrect.');
  closeSessionStreams(request.sessionID);
  await new Promise<void>((resolve,reject)=>request.session.regenerate(error=>error?reject(error):resolve()));
  request.session.userId=user.id; request.session.role=user.role as 'owner'|'editor';
  request.session.authVersion=user.authVersion; request.session.csrfToken=getCsrfToken();
  const updated = await db.user.update({where:{id:user.id},data:{lastLoginAt:new Date()}});
  await new Promise<void>((resolve,reject)=>request.session.save(error=>error?reject(error):resolve()));
  response.json({user:publicUser(updated),csrfToken:request.session.csrfToken});
});
authRouter.post('/change-password', requireAuth, async (request,response) => {
  if (request.session.originalUserId) throw new HttpError(403,'FORBIDDEN','Exit impersonation before changing a password.');
  const input=passwordSchema.parse(request.body);
  const user=await db.user.findUniqueOrThrow({where:{id:request.session.userId!}});
  if (!user.mustChangePassword && (!input.currentPassword || !await verifyPassword(input.currentPassword,user.passwordHash)))
    throw new HttpError(400,'CURRENT_PASSWORD_REQUIRED','Current password is required and must match.');
  if (await verifyPassword(input.newPassword,user.passwordHash)) throw new HttpError(400,'VALIDATION_ERROR','Choose a different password.');
  const passwordHash=await hashPassword(input.newPassword);
  const updated=await db.$transaction(async tx=>{
    const changed=await tx.user.updateMany({where:{id:user.id,authVersion:user.authVersion,status:'active'},data:{passwordHash,mustChangePassword:false,authVersion:{increment:1}}});
    if(changed.count!==1)throw new HttpError(401,'UNAUTHORIZED','Your session changed. Sign in again.');
    const result=await tx.user.findUniqueOrThrow({where:{id:user.id}});
    await revokeSessions(tx,user.id); await audit(tx,user.id,'password.changed',user.id); return result;
  });
  closeUserStreams(user.id);
  await new Promise<void>((resolve,reject)=>request.session.regenerate(error=>error?reject(error):resolve()));
  request.session.userId=user.id;request.session.role=user.role as 'owner'|'editor';request.session.authVersion=updated.authVersion;request.session.csrfToken=getCsrfToken();
  await new Promise<void>((resolve,reject)=>request.session.save(error=>error?reject(error):resolve()));
  publishToUser(user.id,{type:'account.changed',actorUserId:user.id,entityId:user.id});
  response.json({user:publicUser(updated),csrfToken:request.session.csrfToken});
});
authRouter.post('/logout', (request,response,next)=>{
  closeSessionStreams(request.sessionID);
  request.session.destroy(error=>{
    if(error){next(error);return;}
    response.clearCookie('personal-os.sid',{path:'/',httpOnly:true,sameSite:'lax',secure:env.NODE_ENV==='production'});response.status(204).end();
  });
});
