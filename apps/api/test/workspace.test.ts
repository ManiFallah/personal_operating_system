import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl || !/^personal_os_test(?:_|$)/.test(new URL(testUrl).pathname.slice(1))) throw new Error('Set TEST_DATABASE_URL to an isolated personal_os_test database. Tests never target the owner database.');
process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = 'test';
const { createApp, sessionPool, sessionStore } = await import('../src/app.js');
const { db } = await import('../src/config/database.js');
const { hashPassword } = await import('../src/services/password.js');
const { defaultPreferences } = await import('@personal-os/shared');
const app = createApp();
const client = request.agent(app);
const stranger = request.agent(app);
const password = randomBytes(20).toString('hex');
const marker = randomBytes(8).toString('hex');
let ownerId = ''; let otherId = ''; let csrf = ''; let areaId = ''; let goalId = ''; let taskId = '';
const origin = process.env.WEB_ORIGIN || 'http://localhost:3000';
const title = { 'fa-IR': 'یک قدم واقعی بردار', 'en-US': 'Take a real step' };
const mutate = (method:'post'|'patch',path:string,body:unknown) => client[method]('/api/v1'+path).set('Origin',origin).set('X-CSRF-Token',csrf).send(body);
before(async()=>{
  ownerId=(await db.user.create({data:{email:marker+'@test.local',name:'Test owner',passwordHash:await hashPassword(password),preferences:defaultPreferences}})).id;
  otherId=(await db.user.create({data:{email:marker+'-other@test.local',name:'Other owner',passwordHash:await hashPassword(password),preferences:defaultPreferences}})).id;
});
after(async()=>{
  if(ownerId||otherId) {
    const ownerIds=[ownerId,otherId].filter(Boolean);
    await db.task.deleteMany({where:{ownerId:{in:ownerIds}}});
    await db.goal.updateMany({where:{ownerId:{in:ownerIds}},data:{parentId:null}});
    await db.goal.deleteMany({where:{ownerId:{in:ownerIds}}});
    await db.area.deleteMany({where:{ownerId:{in:ownerIds}}});
    await db.auditLog.deleteMany({where:{actorUserId:{in:ownerIds}}});
    await db.user.deleteMany({where:{id:{in:ownerIds}}});
    // Remove only sessions belonging to this test's owner records.
    await db.$executeRaw`DELETE FROM "session" WHERE sess->>'userId' = ${ownerId} OR sess->>'userId' = ${otherId}`;
  }
  sessionStore.close();await Promise.all([db.$disconnect(),sessionPool.end()]);
});
test('real session, ownership, CRUD, scheduling and preferences',async(t)=>{
  await t.test('anonymous reads and writes are rejected',async()=>{
    await stranger.get('/api/v1/workspace').expect(401);
    await stranger.post('/api/v1/tasks').send({title}).expect(403);
  });
  await t.test('login requires a CSRF token and allowed Origin',async()=>{
    await client.post('/api/v1/auth/login').set('Origin',origin).send({email:marker+'@test.local',password}).expect(403);
    csrf=(await client.get('/api/v1/auth/csrf').expect(200)).body.csrfToken;
    await client.post('/api/v1/auth/login').set('Origin','https://untrusted.example').set('X-CSRF-Token',csrf).send({email:marker+'@test.local',password}).expect(403);
    await mutate('post','/auth/login',{email:marker+'@test.local',password:'wrong'}).expect(401);
    const result=await mutate('post','/auth/login',{email:marker+'@test.local',password}).expect(200);
    assert.notEqual(result.body.csrfToken,csrf);csrf=result.body.csrfToken;
    assert.match(result.headers['set-cookie'].join(';'),/HttpOnly/);
    assert.match(result.headers['set-cookie'].join(';'),/SameSite=Lax/);
    assert.ok(await db.session.count()>0);
    await client.get('/api/v1/auth/me').expect(200);
  });
  await t.test('create area, goal and scheduled task with UTC roundtrip',async()=>{
    areaId=(await mutate('post','/areas',{name:title,color:'#D5F268'}).expect(201)).body.id;
    goalId=(await mutate('post','/goals',{title,horizon:'month',areaId}).expect(201)).body.id;
    const result=await mutate('post','/tasks',{title,goalId,areaId,status:'planned',scheduledStartAt:'2026-10-23T06:30:00.000Z',scheduledEndAt:'2026-10-23T07:00:00.000Z'}).expect(201);
    taskId=result.body.id;assert.equal(result.body.scheduledStartAt,'2026-10-23T06:30:00.000Z');
    assert.equal((await db.task.findUniqueOrThrow({where:{id:taskId}})).titleFa,title['fa-IR']);
    await mutate('patch','/tasks/'+taskId,{scheduledEndAt:'2026-10-23T05:00:00.000Z'}).expect(400);
    await mutate('post','/tasks',{title:{'fa-IR':'','en-US':''}}).expect(400);
  });
  await t.test('cannot read or reference another owner’s objects',async()=>{
    const foreign=await db.area.create({data:{ownerId:otherId,nameFa:'خصوصی',nameEn:'Private',color:'#ffffff'}});
    await mutate('patch','/areas/'+foreign.id,{color:'#000000'}).expect(404);
    await mutate('post','/tasks',{title,areaId:foreign.id}).expect(404);
    const workspace=await client.get('/api/v1/workspace').expect(200);
    assert.ok(!workspace.body.areas.some((area:{id:string})=>area.id===foreign.id));
  });
  await t.test('goal cycle prevention and real progress',async()=>{
    const child=(await mutate('post','/goals',{title,parentId:goalId}).expect(201)).body.id as string;
    await mutate('patch','/goals/'+goalId,{parentId:child}).expect(400);
    await mutate('patch','/goals/'+goalId,{nextActionId:taskId}).expect(200);
    await mutate('patch','/tasks/'+taskId,{status:'done'}).expect(200);
    const result=await client.get('/api/v1/goals/'+goalId).expect(200);
    assert.equal(result.body.progress,100);assert.equal(result.body.completedTasks,1);assert.equal(result.body.needsPlanning,true);
    assert.ok((await db.task.findUniqueOrThrow({where:{id:taskId}})).completedAt);
    await mutate('patch','/tasks/'+taskId,{status:'archived'}).expect(200);
    assert.equal((await client.get('/api/v1/goals/'+goalId)).body.totalTasks,0);
    await mutate('patch','/tasks/'+taskId,{status:'planned'}).expect(200);
  });
  await t.test('locale and direction persist independently',async()=>{
    const next={...defaultPreferences,locale:'en-US',direction:'rtl',calendar:'gregorian',timeZone:'America/New_York'};
    await mutate('patch','/preferences',next).expect(200);
    const preferences=(await client.get('/api/v1/workspace')).body.preferences;
    assert.equal(preferences.locale,'en-US');assert.equal(preferences.direction,'rtl');assert.equal(preferences.timeZone,'America/New_York');
    await mutate('patch','/preferences',{...next,timeZone:'not/a-zone'}).expect(400);
  });
  await t.test('logout invalidates the stored session',async()=>{
    await mutate('post','/auth/logout',{}).expect(204);
    await client.get('/api/v1/workspace').expect(401);
  });
});
