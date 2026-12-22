import { describe, expect, it } from 'vitest';
import { redactRequestLog } from './log-redaction.js';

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
