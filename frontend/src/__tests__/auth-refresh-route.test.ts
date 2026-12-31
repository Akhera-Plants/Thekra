/**
 * W1-1 (round 9): a refresh the API turns away for a passing reason (429 from too many page loads, 5xx) must
 * keep the refresh cookie; only a rejected token signs the member out. Every route call also carries the
 * visitor's IP to the API when AUTH_PROXY_SECRET is set.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const cookieSet = vi.fn();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'refresh_token' ? { value: 'old-refresh' } : undefined),
    set: cookieSet,
  }),
}));

const { POST } = await import('@/app/api/auth/refresh/route');

function backendReply(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
}

function refreshRequest() {
  return new Request('http://localhost:3400/api/auth/refresh', {
    method: 'POST',
    headers: { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' },
  });
}

const cleared = () => cookieSet.mock.calls.some(([options]) => options.value === '' && options.maxAge === 0);

describe('POST /api/auth/refresh', () => {
  beforeEach(() => cookieSet.mockClear());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('keeps the cookie when the API answers 429', async () => {
    vi.stubGlobal('fetch', backendReply(429, { error: { code: 'TOO_MANY_REQUESTS' } }));
    const res = await POST(refreshRequest());
    expect(res.status).toBe(429);
    expect(cleared()).toBe(false);
  });

  it('keeps the cookie when the API fails (5xx, body not JSON)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>timeout</html>', { status: 504 })));
    const res = await POST(refreshRequest());
    expect(res.status).toBe(504);
    expect(cleared()).toBe(false);
  });

  it('clears the cookie when the API rejects the token (401)', async () => {
    vi.stubGlobal('fetch', backendReply(401, { error: { code: 'INVALID_REFRESH_TOKEN' } }));
    const res = await POST(refreshRequest());
    expect(res.status).toBe(401);
    expect(cleared()).toBe(true);
  });

  it('sends the visitor IP with the shared secret when one is set', async () => {
    vi.stubEnv('AUTH_PROXY_SECRET', 'route-secret');
    const fetchMock = backendReply(429, {});
    vi.stubGlobal('fetch', fetchMock);
    await POST(refreshRequest());
    const headers = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(headers['X-Thekra-Client-IP']).toBe('203.0.113.7');
    expect(headers['X-Thekra-Proxy-Secret']).toBe('route-secret');
  });

  it('sends no IP header without the secret', async () => {
    const fetchMock = backendReply(429, {});
    vi.stubGlobal('fetch', fetchMock);
    await POST(refreshRequest());
    const headers = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(headers['X-Thekra-Client-IP']).toBeUndefined();
  });
});
