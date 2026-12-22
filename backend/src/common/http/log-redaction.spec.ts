import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import { pinoHttp } from 'pino-http';
import { describe, expect, it } from 'vitest';
import { ADMIN_KEY_HEADER } from '../guards/admin-api-key.guard.js';
import { PROXY_SECRET_HEADER } from '../guards/client-ip-throttler.guard.js';
import { LOG_REDACT_PATHS, redactRequestLog } from './log-redaction.js';

describe('redactRequestLog', () => {
  it('writes the beta-notes device key as [redacted] in url and query', () => {
    const liveQuery = { deviceKey: 'abc-secret', path: '/ar/practice' };
    const logged = redactRequestLog({ url: '/v1/beta-notes/?path=%2Far&deviceKey=abc-secret', query: liveQuery });
    expect(JSON.stringify(logged)).not.toContain('abc-secret');
    expect(logged.url).toBe('/v1/beta-notes/?path=%2Far&deviceKey=[redacted]');
    expect(logged.query).toEqual({ deviceKey: '[redacted]', path: '/ar/practice' });
    expect(liveQuery.deviceKey).toBe('abc-secret');
  });

  it('leaves other urls as they are', () => {
    expect(redactRequestLog({ url: '/v1/sins?page=2' }).url).toBe('/v1/sins?page=2');
  });
});

describe('LOG_REDACT_PATHS', () => {
  it('keeps secret headers out of the request log: authorization, cookie, admin key, proxy secret and set-cookie', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _enc, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const logger = pinoHttp({ redact: LOG_REDACT_PATHS, serializers: { req: redactRequestLog } }, stream);
    const server = createServer((req, res) => {
      logger(req, res);
      res.setHeader('set-cookie', 'refresh=set-cookie-secret; HttpOnly');
      res.end('ok');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}/v1/auth/login`, {
      headers: {
        connection: 'close',
        authorization: 'Bearer access-secret',
        cookie: 'refresh=cookie-secret',
        [ADMIN_KEY_HEADER]: 'admin-key-secret',
        [PROXY_SECRET_HEADER]: 'proxy-secret-value',
        'x-thekra-client-ip': '203.0.113.9',
      },
    });
    await res.text();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    const log = lines.join('');
    expect(log).toContain('203.0.113.9');
    expect(log).toContain('[Redacted]');
    for (const secret of ['access-secret', 'cookie-secret', 'admin-key-secret', 'proxy-secret-value', 'set-cookie-secret']) {
      expect(log).not.toContain(secret);
    }
  });
});
