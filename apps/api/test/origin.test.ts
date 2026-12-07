import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';

process.env.WEB_ORIGIN = 'http://localhost:3000';
process.env.WEB_ALLOWED_ORIGINS = 'http://10.99.191.18:3000';
const { protectMutation } = await import('../src/middleware/auth.js');
const { errorHandler } = await import('../src/middleware/error-handler.js');
const app = express();
const token = 'test-csrf-token';
app.use((req, _res, next) => { Object.assign(req, { session: { csrfToken: token } }); next(); });
app.post('/write', protectMutation, (_req, res) => { res.sendStatus(204); });
app.use(errorHandler);

test('configured localhost and LAN origins pass the same CSRF-protected middleware', async () => {
  for (const origin of ['http://localhost:3000', 'http://10.99.191.18:3000']) {
    await request(app).post('/write').set('Origin', origin).set('X-CSRF-Token', token).expect(204);
  }
});
test('unknown, missing, null, wrong-scheme and wrong-port origins are rejected', async () => {
  for (const origin of [undefined, 'null', 'https://untrusted.example', 'http://10.99.191.18:3001', 'https://10.99.191.18:3000', 'http://localhost:3000.evil.example', 'http://10.99.191.18:3000/']) {
    const call = request(app).post('/write').set('X-CSRF-Token', token);
    if (origin !== undefined) call.set('Origin', origin);
    const result = await call.expect(403);
    assert.equal(result.body.error, 'INVALID_ORIGIN');
  }
});
test('allowed LAN origins still require a valid CSRF token', async () => {
  for (const supplied of [undefined, 'wrong-token', 'x'.repeat(token.length)]) {
    const call = request(app).post('/write').set('Origin', 'http://10.99.191.18:3000');
    if (supplied !== undefined) call.set('X-CSRF-Token', supplied);
    const result = await call.expect(403);
    assert.equal(result.body.error, 'INVALID_CSRF');
  }
});

const { webOriginSettingsSchema } = await import('../src/config/web-origins.js');
test('origin settings preserve the single-origin default and normalize explicit additions', () => {
  assert.deepEqual(webOriginSettingsSchema.parse({}), { WEB_ORIGIN: 'http://localhost:3000', WEB_ALLOWED_ORIGINS: [] });
  assert.deepEqual(webOriginSettingsSchema.parse({
    WEB_ORIGIN: ' http://localhost:3000/ ',
    WEB_ALLOWED_ORIGINS: ' http://10.99.191.18:3000/ , , https://EXAMPLE.com:443 ',
  }), { WEB_ORIGIN: 'http://localhost:3000', WEB_ALLOWED_ORIGINS: ['http://10.99.191.18:3000', 'https://example.com'] });
});
test('invalid origin configuration fails validation instead of widening access', () => {
  for (const value of ['not a URL', '*', 'https://*.example.com', 'ftp://example.com', 'https://example.com/path', 'https://example.com?query=1', 'https://example.com#fragment', 'https://user:password@example.com']) {
    assert.equal(webOriginSettingsSchema.safeParse({ WEB_ALLOWED_ORIGINS: value }).success, false, value);
    assert.equal(webOriginSettingsSchema.safeParse({ WEB_ORIGIN: value }).success, false, value);
  }
});
