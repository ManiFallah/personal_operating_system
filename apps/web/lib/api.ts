export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
let csrfToken: string | null = null;
export const setCsrfToken = (token: string | null): void => { csrfToken = token; };
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}, retryCsrf = true): Promise<T> {
  const method = options.method || 'GET';
  if (method !== 'GET' && !csrfToken) {
    const response = await fetch('/api/v1/auth/csrf', { credentials: 'include', cache: 'no-store' });
    if (!response.ok) throw new ApiError(response.status, 'CONNECTION', 'Could not start a session.');
    csrfToken = (await response.json() as { csrfToken: string }).csrfToken;
  }
  const response = await fetch('/api/v1' + path, { method, credentials: 'include', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...(method !== 'GET' ? { 'X-CSRF-Token': csrfToken! } : {}) },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: string; message?: string };
    if (payload.error === 'INVALID_CSRF') {
      csrfToken = null;
      // The middleware rejected the request before any write. Another tab may have rotated the session.
      if (retryCsrf) return api<T>(path, options, false);
    }
    throw new ApiError(response.status, payload.error || 'CONNECTION', payload.message || 'Request failed.');
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
