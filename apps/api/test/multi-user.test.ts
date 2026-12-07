import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import request from 'supertest';
const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl || !/^personal_os_test(?:_|$)/.test(new URL(testUrl).pathname.slice(1))) throw new Error('Use an isolated personal_os_test database.');
process.env.DATABASE_URL = testUrl; process.env.NODE_ENV = 'test';
const { createApp, sessionPool, sessionStore } = await import('../src/app.js');
const { db } = await import('../src/config/database.js');
const { hashPassword } = await import('../src/services/password.js');
const { closeAllStreams } = await import('../src/services/realtime.js');
const { defaultPreferences } = await import('@personal-os/shared');
const app = createApp(); const server = app.listen(0);
await new Promise<void>(resolve => server.once('listening', resolve));
const address = server.address();
if (!address || typeof address === 'string') throw new Error('No test port.');
const base = 'http://127.0.0.1:' + address.port;
const origin = process.env.WEB_ORIGIN || 'http://localhost:3000';
const marker = randomBytes(8).toString('hex'), password = randomBytes(20).toString('hex');
const ids = new Set<string>(); const aborts: AbortController[] = [];
const title = { 'fa-IR': 'گام آزمایشی', 'en-US': 'An isolated step' };
function session() {
  const agent = request.agent(app);
  let csrf = '', cookie = '';
  return {
    agent,
    async login(email: string, secret: string) {
      csrf = (await agent.get('/api/v1/auth/csrf').expect(200)).body.csrfToken;
      const result = await agent.post('/api/v1/auth/login').set('Origin', origin).set('X-CSRF-Token', csrf).send({ email, password: secret }).expect(200);
      csrf = result.body.csrfToken; cookie = (result.headers['set-cookie'] as unknown as string[])[0].split(';')[0]; return result;
    },
    async write(method: 'post' | 'patch' | 'delete', path: string, body: unknown = {}, status = 200) {
      const result = await agent[method]('/api/v1' + path).set('Origin', origin).set('X-CSRF-Token', csrf).send(body).expect(status);
      if (result.body.csrfToken) { csrf = result.body.csrfToken; cookie = (result.headers['set-cookie'] as unknown as string[])[0].split(';')[0]; }
      return result;
    },
    async stream() {
      const controller = new AbortController(); aborts.push(controller);
      const response = await fetch(base + '/api/v1/events', { headers: { Cookie: cookie }, signal: controller.signal });
      assert.equal(response.status, 200); assert.match(response.headers.get('content-type') || '', /text\/event-stream/);
      const reader = response.body!.getReader(); const decoder = new TextDecoder();
      let buffer = ''; const events: Record<string, string>[] = [];
      const ready = await reader.read(); buffer += decoder.decode(ready.value, { stream: true }); assert.match(buffer, /event: ready/);
      const pump = (async () => {
        try { while (true) {
          const chunk = await reader.read(); if (chunk.done) break;
          buffer += decoder.decode(chunk.value, { stream: true });
          let boundary: number;
          while ((boundary = buffer.indexOf('\n\n')) >= 0) {
            const frame = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 2);
            const line = frame.split('\n').find(value => value.startsWith('data: '));
            if (frame.includes('event: update') && line) events.push(JSON.parse(line.slice(6)));
          }
        } } catch (error) { if (!controller.signal.aborted) throw error; }
      })();
      return { events, close: () => controller.abort(), pump };
    },
  };
}
async function waitFor(predicate: () => boolean): Promise<void> {
  const deadline = Date.now() + 2500;
  while (!predicate()) { if (Date.now() > deadline) assert.fail('Timed out waiting for live event.'); await delay(10); }
}
after(async () => {
  for (const controller of aborts) controller.abort(); closeAllStreams();
  await new Promise<void>(resolve => server.close(() => resolve()));
  const owned = [...ids];
  await db.task.deleteMany({ where: { ownerId: { in: owned } } });
  await db.goal.updateMany({ where: { ownerId: { in: owned } }, data: { parentId: null } });
  await db.goal.deleteMany({ where: { ownerId: { in: owned } } }); await db.area.deleteMany({ where: { ownerId: { in: owned } } });
  await db.session.deleteMany({ where: { OR: owned.flatMap(id => [{ sess: { path: ['userId'], equals: id } }, { sess: { path: ['originalUserId'], equals: id } }]) } });
  await db.auditLog.deleteMany({ where: { actorUserId: { in: owned } } });
  await db.user.deleteMany({ where: { id: { in: owned } } });
  sessionStore.close(); await Promise.all([db.$disconnect(), sessionPool.end()]);
});
test('multi-user lifecycle, authorization, impersonation and live isolation', { timeout: 60000 }, async t => {
  const owner = await db.user.create({ data: { email: marker + '@test.local', name: 'Owner', role: 'owner', passwordHash: await hashPassword(password), preferences: defaultPreferences } }); ids.add(owner.id);
  const admin = session(), editor = session(), peer = session(), outsider = session(), adminPeer = session();
  await admin.login(owner.email, password); await adminPeer.login(owner.email, password);
  let editorId = '', editorPassword = '', taskId = '', goalId = '', areaId = '';
  await t.test('owner creates a normalized account without leaking secrets in reads', async () => {
    const result = await admin.write('post', '/admin/users', { email: marker + '-EDITOR@Test.Local', name: 'Editor' }, 201);
    editorId = result.body.id; editorPassword = result.body.temporaryPassword; ids.add(editorId);
    assert.equal(result.body.email, marker + '-editor@test.local'); assert.equal(result.body.role, 'editor'); assert.equal(result.body.mustChangePassword, true);
    assert.ok(editorPassword.length >= 12); assert.equal(result.body.passwordHash, undefined);
    const listed = await admin.agent.get('/api/v1/admin/users').expect(200);
    assert.ok(listed.body.every((entry: Record<string, unknown>) => !('passwordHash' in entry) && !('temporaryPassword' in entry)));
    await admin.write('post', '/admin/users', { email: result.body.email, name: 'Duplicate' }, 409);
  });
  await t.test('temporary password gates data and change rotates sessions', async () => {
    await editor.login(marker + '-editor@test.local', editorPassword);
    await peer.login(marker + '-editor@test.local', editorPassword);
    await editor.agent.get('/api/v1/workspace').expect(403);
    await editor.write('post', '/tasks', { title }, 403);
    await editor.write('post', '/auth/change-password', { newPassword: password + '-editor' });
    await peer.agent.get('/api/v1/auth/me').expect(401);
    await editor.agent.get('/api/v1/workspace').expect(200);
    await peer.login(marker + '-editor@test.local', password + '-editor');
    await editor.agent.get('/api/v1/admin/users').expect(403);
    await editor.write('post', '/admin/users', { email: 'no@test.local', name: 'No' }, 403);
    await editor.write('post', '/auth/change-password', { newPassword: password + '-another' }, 400);
  });
  const outsiderUser = await db.user.create({ data: { email: marker + '-other@test.local', name: 'Private', passwordHash: await hashPassword(password), preferences: defaultPreferences } }); ids.add(outsiderUser.id);
  await outsider.login(outsiderUser.email, password);
  const editorStream = await editor.stream(), peerStream = await peer.stream(), outsideStream = await outsider.stream(), ownerStream = await adminPeer.stream();
  await t.test('SSE broadcasts commits to the same user and isolates all other workspaces', async () => {
    areaId = (await editor.write('post', '/areas', { name: title, color: '#D5F268' }, 201)).body.id;
    goalId = (await editor.write('post', '/goals', { title, areaId }, 201)).body.id;
    taskId = (await editor.write('post', '/tasks', { title, areaId, goalId }, 201)).body.id;
    await waitFor(() => peerStream.events.some(event => event.entityId === taskId));
    assert.ok(editorStream.events.some(event => event.entityId === taskId));
    assert.ok(peerStream.events.every(event => event.actorUserId === editorId && event.targetUserId === editorId && event.id && event.occurredAt));
    assert.equal(outsideStream.events.length, 0); assert.equal(ownerStream.events.length, 0);
    await outsider.agent.get('/api/v1/tasks/' + taskId).expect(404);
    await outsider.write('patch', '/tasks/' + taskId, { status: 'done' }, 404);
    await outsider.write('post', '/tasks', { title, goalId }, 404);
    await outsider.write('delete', '/tasks/' + taskId, {}, 404);
    await admin.agent.get('/api/v1/tasks/' + taskId).expect(404);
    await peer.write('patch', '/tasks/' + taskId, { description: 'last valid save' });
    assert.equal((await editor.agent.get('/api/v1/tasks/' + taskId)).body.description, 'last valid save');
  });
  await t.test('new connections resync persisted changes after a missed event', async () => {
    const before = peerStream.events.length; peerStream.close(); await peerStream.pump;
    await editor.write('patch', '/tasks/' + taskId, { reason: 'saved while disconnected' });
    assert.equal(peerStream.events.length, before);
    const reconnected = await peer.stream();
    assert.equal((await peer.agent.get('/api/v1/workspace')).body.tasks.find((row: {id:string}) => row.id === taskId).reason, 'saved while disconnected');
    await editor.write('patch', '/preferences', { ...defaultPreferences, locale: 'en-US', direction: 'ltr' });
    await waitFor(() => reconnected.events.some(event => event.type === 'preferences.updated'));
    assert.equal((await peer.agent.get('/api/v1/preferences')).body.locale, 'en-US');
    // Keep the original collector used by the impersonation assertion attached to the new stream.
    peerStream.events = reconnected.events;
  });
  await t.test('owner impersonates with explicit identity, audit and safe exit', async () => {
    const result = await admin.write('post', '/admin/users/' + editorId + '/impersonate');
    assert.equal(result.body.user.id, editorId); assert.equal(result.body.user.impersonating, true);
    await admin.agent.get('/api/v1/admin/users').expect(403);
    await admin.write('post', '/auth/change-password', { newPassword: password + '-bad' }, 403);
    await admin.write('patch', '/tasks/' + taskId, { description: 'owner assistance' });
    await waitFor(() => peerStream.events.some(event => event.actorUserId === owner.id && event.entityId === taskId));
    await admin.write('patch', '/goals/' + goalId, { description: 'owner-assisted goal' });
    await waitFor(() => peerStream.events.some(event => event.type === 'goal.updated' && event.actorUserId === owner.id && event.entityId === goalId));
    assert.equal((await admin.agent.get('/api/v1/workspace')).body.tasks[0].description, 'owner assistance');
    const exit = await admin.write('post', '/admin/impersonation/exit');
    assert.equal(exit.body.user.id, owner.id); assert.equal(exit.body.user.impersonating, false);
    assert.equal((await admin.agent.get('/api/v1/workspace')).body.tasks.length, 0);
    const log = (await admin.agent.get('/api/v1/admin/audit').expect(200)).body as {action: string; targetUserId: string}[];
    assert.ok(log.some(row => row.action === 'impersonation.started' && row.targetUserId === editorId));
    assert.ok(log.some(row => row.action === 'impersonation.ended'));
    assert.ok(log.some(row => row.action === 'task.updated' && row.targetUserId === editorId));
  });
  await t.test('account edits reach owner sessions and reset invalidates old credentials', async () => {
    await admin.write('patch', '/admin/users/' + editorId, { name: 'Updated editor', email: marker + '-updated@test.local' });
    await waitFor(() => ownerStream.events.some(event => event.type === 'user.updated' && event.entityId === editorId));
    assert.equal((await editor.agent.get('/api/v1/auth/me')).body.name, 'Updated editor');
    const reset = await admin.write('post', '/admin/users/' + editorId + '/reset-password');
    await editor.agent.get('/api/v1/workspace').expect(401); await peer.agent.get('/api/v1/auth/me').expect(401);
    await editor.login(marker + '-updated@test.local', reset.body.temporaryPassword);
    await editor.agent.get('/api/v1/workspace').expect(403);
    await editor.write('post', '/auth/change-password', { newPassword: password + '-reset' });
    await admin.write('patch', '/admin/users/' + editorId, { status: 'disabled' });
    await editor.agent.get('/api/v1/workspace').expect(401);
    await admin.write('patch', '/admin/users/' + editorId, { status: 'active' });
    await editor.login(marker + '-updated@test.local', password + '-reset');
  });
  await t.test('deleting parents and areas detaches dependent personal objects', async () => {
    const linkedArea = (await editor.write('post', '/areas', { name: title, color: '#ffffff' }, 201)).body.id;
    const parent = (await editor.write('post', '/goals', { title, areaId: linkedArea }, 201)).body.id;
    const child = (await editor.write('post', '/goals', { title, parentId: parent, areaId: linkedArea }, 201)).body.id;
    const linkedTask = (await editor.write('post', '/tasks', { title, goalId: parent, areaId: linkedArea }, 201)).body.id;
    await editor.write('patch', '/goals/' + parent, { nextActionId: linkedTask });
    await editor.write('delete', '/tasks/' + linkedTask, {}, 204);
    assert.equal((await editor.agent.get('/api/v1/goals/' + parent)).body.nextActionId, null);
    const survivingTask = (await editor.write('post', '/tasks', { title, goalId: parent, areaId: linkedArea }, 201)).body.id;
    await editor.write('delete', '/goals/' + parent, {}, 204);
    assert.equal((await editor.agent.get('/api/v1/goals/' + child)).body.parentId, null);
    assert.equal((await editor.agent.get('/api/v1/tasks/' + survivingTask)).body.goalId, null);
    await editor.write('delete', '/areas/' + linkedArea, {}, 204);
    assert.equal((await editor.agent.get('/api/v1/tasks/' + survivingTask)).body.areaId, null);
    assert.equal((await editor.agent.get('/api/v1/goals/' + child)).body.areaId, null);
    await editor.write('delete', '/tasks/' + survivingTask, {}, 204);
    await editor.write('delete', '/goals/' + child, {}, 204);
  });
  await t.test('role changes apply to existing sessions without another login', async () => {
    await admin.write('patch', '/admin/users/' + editorId, { role: 'owner' });
    await editor.agent.get('/api/v1/admin/users').expect(200);
    await admin.write('patch', '/admin/users/' + editorId, { role: 'editor' });
    await editor.agent.get('/api/v1/admin/users').expect(403);
  });
  await t.test('deletes clean references and publish committed deletion events', async () => {
    const stream = await editor.stream();
    await editor.write('delete', '/tasks/' + taskId, {}, 204);
    await waitFor(() => stream.events.some(event => event.type === 'task.deleted'));
    await editor.write('delete', '/goals/' + goalId, {}, 204);
    await editor.write('delete', '/areas/' + areaId, {}, 204);
    assert.equal((await editor.agent.get('/api/v1/workspace')).body.tasks.length, 0);
    await editor.write('post', '/tasks', { title }, 201);
    await admin.write('delete', '/admin/users/' + editorId, {}, 204);
    assert.equal(await db.user.findUnique({ where: { id: editorId } }), null);
    assert.equal(await db.task.count({ where: { ownerId: editorId } }), 0);
    await editor.agent.get('/api/v1/workspace').expect(401);
  });
  await t.test('last owner and current account safeguards', async () => {
    await admin.write('patch', '/admin/users/' + owner.id, { status: 'disabled' }, 400);
    await admin.write('delete', '/admin/users/' + owner.id, {}, 400);
    if (await db.user.count({ where: { role: 'owner', status: 'active' } }) === 1) {
      const result = await admin.write('patch', '/admin/users/' + owner.id, { role: 'editor' }, 400);
      assert.equal(result.body.error, 'LAST_OWNER');
    }
  });
  await t.test('concurrent owner demotions preserve one active owner', async () => {
    const created = await admin.write('post', '/admin/users', { email: marker + '-owner@test.local', name: 'Second owner', role: 'owner' }, 201);
    ids.add(created.body.id);
    const coOwner = session();
    await coOwner.login(created.body.email, created.body.temporaryPassword);
    await coOwner.write('post', '/auth/change-password', { newPassword: password + '-coowner' });
    const results = await Promise.allSettled([
      admin.write('patch', '/admin/users/' + owner.id, { role: 'editor' }),
      coOwner.write('patch', '/admin/users/' + created.body.id, { role: 'editor' }),
    ]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(await db.user.count({ where: { id: { in: [owner.id, created.body.id] }, role: 'owner', status: 'active' } }), 1);
  });

});
