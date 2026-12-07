import { Router, type Router as ExpressRouter } from 'express';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { db } from '../../config/database.js';
import { defaultPreferences } from '@personal-os/shared';
import { requireOwner } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error-handler.js';
import { hashPassword } from '../../services/password.js';
import { adminUser, publicUser, audit, lockOwners, assertOwnerRemains, revokeSessions } from '../../services/accounts.js';
import { closeUserStreams, closeSessionStreams, publishToUser } from '../../services/realtime.js';
import { getCsrfToken } from '../../middleware/auth.js';
export const adminRouter: ExpressRouter = Router();
const fields = {email:z.string().trim().email().max(254).transform(value=>value.toLowerCase()),name:z.string().trim().min(1).max(120),role:z.enum(['owner','editor'])};
const saveSession = (request:import('express').Request):Promise<void> => new Promise((resolve,reject)=>request.session.save(error=>error?reject(error):resolve()));
const regenerate = (request:import('express').Request):Promise<void> => new Promise((resolve,reject)=>request.session.regenerate(error=>error?reject(error):resolve()));
const notify = async (targetUserId:string,type:string,actorUserId:string):Promise<void> => {
  const owners=await db.user.findMany({where:{role:'owner',status:'active'},select:{id:true}});
  for(const id of new Set([targetUserId,...owners.map(user=>user.id)])) publishToUser(id,{type,actorUserId,entityId:targetUserId});
};
// This route must remain reachable while acting as an editor.
adminRouter.post('/impersonation/exit',async(request,response)=>{
  const originalId=request.session.originalUserId;
  if(!originalId) throw new HttpError(400,'NOT_IMPERSONATING','Not impersonating.');
  const owner=await db.user.findUniqueOrThrow({where:{id:originalId}});
  closeSessionStreams(request.sessionID);
  await db.$transaction(tx=>audit(tx,originalId,'impersonation.ended',request.session.userId));
  await regenerate(request);
  request.session.userId=owner.id;request.session.role='owner';request.session.authVersion=owner.authVersion;request.session.csrfToken=getCsrfToken();
  await saveSession(request);response.json({user:publicUser(owner),csrfToken:request.session.csrfToken});
});
adminRouter.use(requireOwner);
adminRouter.get('/users',async(_request,response)=>response.json((await db.user.findMany({orderBy:{createdAt:'asc'}})).map(adminUser)));
adminRouter.get('/audit',async(_request,response)=>response.json(await db.auditLog.findMany({orderBy:{createdAt:'desc'},take:100})));
adminRouter.get('/users/:id',async(request,response)=>{
  const user=await db.user.findUnique({where:{id:String(request.params.id)}});
  if(!user)throw new HttpError(404,'NOT_FOUND','User not found.');
  response.json(adminUser(user));
});
adminRouter.post('/users',async(request,response)=>{
  const input=z.object({...fields,role:fields.role.default('editor'),password:z.string().min(12).max(256).optional()}).parse(request.body);
  const temporaryPassword=input.password??randomBytes(18).toString('base64url');
  const passwordHash=await hashPassword(temporaryPassword);const actor=request.session.userId!;
  const user=await db.$transaction(async tx=>{
    const result=await tx.user.create({data:{email:input.email,name:input.name,role:input.role,passwordHash,mustChangePassword:true,preferences:defaultPreferences,createdByUserId:actor}});
    await audit(tx,actor,'user.created',result.id);return result;
  });
  await notify(user.id,'user.created',actor);
  response.status(201).json({...adminUser(user),temporaryPassword});
});
adminRouter.patch('/users/:id',async(request,response)=>{
  const id=String(request.params.id),actor=request.session.userId!;
  const patch=z.object({...Object.fromEntries(Object.entries(fields).map(([key,schema])=>[key,schema.optional()])),status:z.enum(['active','disabled']).optional()}).parse(request.body) as {name?:string;email?:string;role?:'owner'|'editor';status?:'active'|'disabled'};
  const user=await db.$transaction(async tx=>{
    await lockOwners(tx);
    const existing=await tx.user.findUnique({where:{id}});
    if(!existing)throw new HttpError(404,'NOT_FOUND','User not found.');
    if(id===actor&&patch.status==='disabled')throw new HttpError(400,'INVALID_ACCOUNT','You cannot disable your current account.');
    await assertOwnerRemains(tx,existing,patch.role??existing.role,patch.status??existing.status);
    const revoking=patch.status!==undefined&&patch.status!==existing.status;
    const result=await tx.user.update({where:{id},data:{...patch,...(revoking?{authVersion:{increment:1}}:{})}});
    if(revoking)await revokeSessions(tx,id);
    await audit(tx,actor,'user.updated',id);return result;
  });
  await notify(id,'user.updated',actor);closeUserStreams(id);
  response.json(adminUser(user));
});
adminRouter.post('/users/:id/reset-password',async(request,response)=>{
  const id=String(request.params.id),actor=request.session.userId!;
  if(id===actor)throw new HttpError(400,'INVALID_ACCOUNT','Use change password for your own account.');
  const temporaryPassword=randomBytes(18).toString('base64url');const passwordHash=await hashPassword(temporaryPassword);
  await db.$transaction(async tx=>{
    if(!await tx.user.findUnique({where:{id}}))throw new HttpError(404,'NOT_FOUND','User not found.');
    await tx.user.update({where:{id},data:{passwordHash,mustChangePassword:true,authVersion:{increment:1}}});
    await revokeSessions(tx,id);await audit(tx,actor,'password.reset',id);
  });
  await notify(id,'password.reset',actor);closeUserStreams(id);
  response.json({temporaryPassword});
});
adminRouter.delete('/users/:id',async(request,response)=>{
  const id=String(request.params.id),actor=request.session.userId!;
  if(id===actor)throw new HttpError(400,'INVALID_ACCOUNT','You cannot delete your current account.');
  await db.$transaction(async tx=>{
    await lockOwners(tx);const user=await tx.user.findUnique({where:{id}});
    if(!user)throw new HttpError(404,'NOT_FOUND','User not found.');
    await assertOwnerRemains(tx,user,'editor','disabled');
    await tx.task.deleteMany({where:{ownerId:id}});
    await tx.goal.updateMany({where:{ownerId:id},data:{parentId:null}});
    await tx.goal.deleteMany({where:{ownerId:id}});
    await tx.area.deleteMany({where:{ownerId:id}});
    await revokeSessions(tx,id);await tx.user.delete({where:{id}});
    await audit(tx,actor,'user.deleted',id);
  });
  await notify(id,'user.deleted',actor);closeUserStreams(id);response.status(204).end();
});
adminRouter.post('/users/:id/impersonate',async(request,response)=>{
  const id=String(request.params.id),actor=request.session.userId!;
  if(id===actor)throw new HttpError(400,'INVALID_ACCOUNT','Already in your own workspace.');
  const target=await db.user.findUnique({where:{id}}),owner=await db.user.findUniqueOrThrow({where:{id:actor}});
  if(!target||target.status!=='active')throw new HttpError(404,'NOT_FOUND','Active user not found.');
  await db.$transaction(tx=>audit(tx,actor,'impersonation.started',id));
  closeSessionStreams(request.sessionID);await regenerate(request);
  request.session.originalUserId=actor;request.session.originalRole='owner';request.session.originalAuthVersion=owner.authVersion;
  request.session.userId=id;request.session.role=target.role as 'owner'|'editor';request.session.authVersion=target.authVersion;
  request.session.impersonatingUserId=id;request.session.csrfToken=getCsrfToken();await saveSession(request);
  response.json({user:publicUser(target,true),csrfToken:request.session.csrfToken});
});
