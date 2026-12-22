import { describe, expect, it } from 'vitest';
import { LoginAttempts, PER_ADDRESS_RULE, PER_EMAIL_RULE } from './login-attempts.js';

const now = 1_000_000;
const paused = (attempts: LoginAttempts, email: string, ip: string, at = now) => {
  try {
    attempts.assertOpen(email, ip, at);
    return false;
  } catch (error) {
    expect(error).toMatchObject({ status: 429 });
    return true;
  }
};

describe('LoginAttempts', () => {
  it('pauses one email on one address after its limit, not the member on another address', () => {
    const attempts = new LoginAttempts();
    for (let i = 0; i < PER_ADDRESS_RULE.limit; i++) attempts.recordFailure(' Member@Thekra.test ', '203.0.113.1', now);
    expect(paused(attempts, 'member@thekra.test', '203.0.113.1')).toBe(true);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.1')).toBe(false);
    expect(paused(attempts, 'member@thekra.test', '203.0.113.1', now + PER_ADDRESS_RULE.blockMs)).toBe(false);
  });

  it('slows guessing spread over many addresses with a short pause per email', () => {
    const attempts = new LoginAttempts();
    for (let i = 0; i < PER_EMAIL_RULE.limit; i++) attempts.recordFailure('member@thekra.test', `100.64.${i >> 8}.${i & 255}`, now);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.1')).toBe(true);
    expect(paused(attempts, 'other@thekra.test', '198.51.100.1')).toBe(false);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.1', now + PER_EMAIL_RULE.blockMs)).toBe(false);
    attempts.recordFailure('member@thekra.test', '100.64.9.9', now + PER_EMAIL_RULE.blockMs);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.1', now + PER_EMAIL_RULE.blockMs)).toBe(true);
  });

  it('a successful sign-in clears both counts', () => {
    const attempts = new LoginAttempts();
    for (let i = 0; i < PER_ADDRESS_RULE.limit - 1; i++) attempts.recordFailure('member@thekra.test', '203.0.113.1', now);
    attempts.recordSuccess('member@thekra.test', '203.0.113.1');
    attempts.recordFailure('member@thekra.test', '203.0.113.1', now);
    expect(paused(attempts, 'member@thekra.test', '203.0.113.1')).toBe(false);
  });
});
