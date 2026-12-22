import { afterEach, describe, expect, it, vi } from 'vitest';

const request = (headers: Record<string, string>) => new Request('https://example.test/api/auth/refresh', { headers });

async function load() {
  vi.resetModules();
  return (await import('./client-ip-headers')).clientIpHeaders;
}

describe('clientIpHeaders', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('sends the first forwarded address with the secret', async () => {
    vi.stubEnv('AUTH_PROXY_SECRET', 's3cret');
    const clientIpHeaders = await load();
    expect(clientIpHeaders(request({ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }))).toEqual({
      'X-Thekra-Client-IP': '203.0.113.9',
      'X-Thekra-Proxy-Secret': 's3cret',
    });
  });

  it('warns once in production when the secret is missing', async () => {
    vi.stubEnv('AUTH_PROXY_SECRET', '');
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const clientIpHeaders = await load();
    expect(clientIpHeaders(request({ 'x-forwarded-for': '203.0.113.9' }))).toEqual({});
    clientIpHeaders(request({ 'x-forwarded-for': '203.0.113.9' }));
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('stays quiet outside production', async () => {
    vi.stubEnv('AUTH_PROXY_SECRET', '');
    vi.stubEnv('NODE_ENV', 'development');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    (await load())(request({}));
    expect(warn).not.toHaveBeenCalled();
  });
});
