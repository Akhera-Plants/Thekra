import { describe, expect, it } from 'vitest';
import { isSessionUnknown } from './session-hint';

describe('isSessionUnknown (و9)', () => {
  it('reads no connection, 429 and 5xx as «could not check», not as a guest', () => {
    for (const status of [0, 429, 500, 502, 503]) expect(isSessionUnknown(status)).toBe(true);
  });
  it('reads a refused or missing cookie as a guest', () => {
    for (const status of [200, 400, 401, 403]) expect(isSessionUnknown(status)).toBe(false);
  });
});
