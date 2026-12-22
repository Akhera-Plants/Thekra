import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLIENT_IP_HEADER, ClientIpResolver, PROXY_SECRET_HEADER } from './client-ip-throttler.guard.js';

const resolver = (secret?: string) => new ClientIpResolver({ get: () => secret } as unknown as ConfigService);
const req = (headers: Record<string, string>) => ({ headers, ip: '10.0.0.1' });

describe('ClientIpResolver', () => {
  afterEach(() => vi.restoreAllMocks());

  it('uses the visitor address only when the secret matches', () => {
    const r = resolver('s3cret');
    expect(r.forwarded(req({ [CLIENT_IP_HEADER]: '203.0.113.9', [PROXY_SECRET_HEADER]: 's3cret' }))).toBe('203.0.113.9');
    expect(r.forwarded(req({ [CLIENT_IP_HEADER]: '203.0.113.9', [PROXY_SECRET_HEADER]: 'other' }))).toBeNull();
  });

  it('warns once when a visitor address comes with the secret unset here or different', () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const unset = resolver(undefined);
    unset.forwarded(req({ [CLIENT_IP_HEADER]: '203.0.113.9', [PROXY_SECRET_HEADER]: 's3cret' }));
    unset.forwarded(req({ [CLIENT_IP_HEADER]: '203.0.113.9', [PROXY_SECRET_HEADER]: 's3cret' }));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('unset here');
    resolver('s3cret').forwarded(req({ [CLIENT_IP_HEADER]: '203.0.113.9' }));
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('says nothing for a request that does not claim a visitor address', () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    resolver(undefined).forwarded(req({}));
    resolver('s3cret').forwarded(req({}));
    expect(warn).not.toHaveBeenCalled();
  });
});
