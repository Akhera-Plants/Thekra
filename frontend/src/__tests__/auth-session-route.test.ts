/** W1-4 (round 9): signing out on the site revokes the session on the API, named by the refresh cookie. */
import { afterEach, describe, expect, it, vi } from 'vitest';

const cookieSet = vi.fn();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'refresh_token' ? { value: 'cookie-refresh' } : undefined),
    set: cookieSet,
  }),
}));

const { DELETE } = await import('@/app/api/auth/session/route');

describe('DELETE /api/auth/session', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the refresh cookie to the API logout and clears it', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await DELETE(new Request('http://localhost:3400/api/auth/session', { method: 'DELETE' }));
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/v1\/auth\/logout$/);
    expect(JSON.parse(init.body as string)).toEqual({ refreshToken: 'cookie-refresh' });
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
    expect(cookieSet).toHaveBeenCalledWith(expect.objectContaining({ value: '', maxAge: 0 }));
  });
});
