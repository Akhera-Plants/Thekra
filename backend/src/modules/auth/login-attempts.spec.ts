import { describe, expect, it } from 'vitest';
import { LOGIN_FAILURE_LIMIT, LOGIN_FAILURE_WINDOW_MS, LoginAttempts } from './login-attempts.js';

describe('LoginAttempts', () => {
  const now = 1_000_000;

  it('pauses one email from one address after the limit of wrong passwords', () => {
    const attempts = new LoginAttempts();
    const key = attempts.keyOf(' Member@Thekra.test ', '203.0.113.1');
    for (let i = 0; i < LOGIN_FAILURE_LIMIT; i++) {
      attempts.assertOpen(key, now);
      attempts.recordFailure(key, now);
    }
    expect(() => attempts.assertOpen(key, now)).toThrow(expect.objectContaining({ status: 429 }));
    expect(() => attempts.assertOpen(attempts.keyOf('member@thekra.test', '198.51.100.1'), now)).not.toThrow();
    expect(() => attempts.assertOpen(key, now + LOGIN_FAILURE_WINDOW_MS)).not.toThrow();
  });

  it('a successful sign-in clears the count', () => {
    const attempts = new LoginAttempts();
    const key = attempts.keyOf('member@thekra.test', '203.0.113.1');
    for (let i = 0; i < LOGIN_FAILURE_LIMIT - 1; i++) attempts.recordFailure(key, now);
    attempts.clear(key);
    attempts.recordFailure(key, now);
    expect(() => attempts.assertOpen(key, now)).not.toThrow();
  });
});
