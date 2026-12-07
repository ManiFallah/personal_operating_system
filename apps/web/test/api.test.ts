import { afterEach, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { api, ApiError, setCsrfToken } from '../lib/api';
afterEach(() => { mock.restoreAll(); setCsrfToken(null); });
test('a rotated CSRF token retries only a rejected write and preserves its payload', async () => {
  setCsrfToken('old-token');
  const calls: { url: string; options?: RequestInit }[] = [];
  let committed = 0;
  mock.method(globalThis, 'fetch', async (input: string, options?: RequestInit) => {
    calls.push({ url: input, options });
    if (input.endsWith('/csrf')) return Response.json({ csrfToken: 'new-token' });
    const headers = options?.headers as Record<string, string>;
    if (headers['X-CSRF-Token'] === 'old-token') return Response.json({ error: 'INVALID_CSRF' }, { status: 403 });
    assert.equal(headers['X-CSRF-Token'], 'new-token'); committed++;
    return Response.json({ id: 'created' }, { status: 201 });
  });
  assert.deepEqual(await api('/tasks', { method: 'POST', body: { title: 'Keep me' } }), { id: 'created' });
  assert.equal(committed, 1); assert.equal(calls.length, 3);
  const [first, , retried] = calls; assert.ok(first && retried);
  assert.equal(first.options?.body, retried.options?.body);
  assert.equal(retried.options?.credentials, 'include');
});
test('authorization failures are not retried', async () => {
  setCsrfToken('token');
  const mocked = mock.method(globalThis, 'fetch', async () => Response.json({ error: 'FORBIDDEN' }, { status: 403 }));
  await assert.rejects(api('/admin/users', { method: 'POST', body: {} }), (error: unknown) => error instanceof ApiError && error.code === 'FORBIDDEN');
  assert.equal(mocked.mock.callCount(), 1);
});
test('CSRF recovery is bounded when the session keeps rotating', async () => {
  setCsrfToken('token');
  let writes = 0;
  mock.method(globalThis, 'fetch', async (input: string) => {
    if (input.endsWith('/csrf')) return Response.json({ csrfToken: 'another-token' });
    writes++; return Response.json({ error: 'INVALID_CSRF' }, { status: 403 });
  });
  await assert.rejects(api('/tasks', { method: 'POST', body: {} }), (error: unknown) => error instanceof ApiError && error.code === 'INVALID_CSRF');
  assert.equal(writes, 2);
});
