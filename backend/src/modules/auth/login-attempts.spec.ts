import { describe, expect, it } from 'vitest';
import { FailureCounter, LoginAttempts, PER_ADDRESS_RULE, PER_EMAIL_RULE } from './login-attempts.js';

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
const spread = (attempts: LoginAttempts, email: string, count: number, at = now, net = 64) => {
  for (let i = 0; i < count; i++) attempts.recordFailure(email, `100.${net}.${i >> 8}.${i & 255}`, at);
};

describe('LoginAttempts', () => {
  it('pauses one email on one address after its limit, not the member on another address', () => {
    const attempts = new LoginAttempts();
    for (let i = 0; i < PER_ADDRESS_RULE.limit; i++) attempts.recordFailure(' Member@Thekra.test ', '203.0.113.1', now);
    expect(paused(attempts, 'member@thekra.test', '203.0.113.1')).toBe(true);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.1')).toBe(false);
    expect(paused(attempts, 'member@thekra.test', '203.0.113.1', now + PER_ADDRESS_RULE.blockMs)).toBe(false);
  });

  it('pauses guessing spread over many addresses, for a while', () => {
    const attempts = new LoginAttempts();
    spread(attempts, 'member@thekra.test', PER_EMAIL_RULE.limit);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.1')).toBe(true);
    expect(paused(attempts, 'other@thekra.test', '198.51.100.1')).toBe(false);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.1', now + PER_EMAIL_RULE.blockMs)).toBe(false);
  });

  it('needs a full limit of new failures for each new pause', () => {
    const attempts = new LoginAttempts();
    spread(attempts, 'member@thekra.test', PER_EMAIL_RULE.limit);
    const later = now + PER_EMAIL_RULE.blockMs;
    spread(attempts, 'member@thekra.test', 1, later, 65);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.1', later)).toBe(false);
    spread(attempts, 'member@thekra.test', PER_EMAIL_RULE.limit - 1, later, 66);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.1', later)).toBe(true);
  });

  it('never pauses the member on an address they signed in from', () => {
    const attempts = new LoginAttempts();
    attempts.recordSuccess('member@thekra.test', '198.51.100.7');
    spread(attempts, 'member@thekra.test', PER_EMAIL_RULE.limit);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.7')).toBe(false);
    expect(paused(attempts, 'member@thekra.test', '198.51.100.8')).toBe(true);
  });

  it('a successful sign-in clears both counts', () => {
    const attempts = new LoginAttempts();
    for (let i = 0; i < PER_ADDRESS_RULE.limit - 1; i++) attempts.recordFailure('member@thekra.test', '203.0.113.1', now);
    attempts.recordSuccess('member@thekra.test', '203.0.113.1');
    attempts.recordFailure('member@thekra.test', '203.0.113.1', now);
    expect(paused(attempts, 'member@thekra.test', '203.0.113.1')).toBe(false);
  });
});

describe('FailureCounter when full', () => {
  const rule = { limit: 2, windowMs: 60_000, blockMs: 60_000 };

  it('forgets the unpaused entry nearest its end, never a paused one', () => {
    const counter = new FailureCounter(rule, 2);
    counter.fail('paused', now);
    counter.fail('paused', now);
    counter.fail('counting', now + 10);
    counter.fail('new', now + 20);
    expect(counter.isBlocked('paused', now + 20)).toBe(true);
    counter.fail('new', now + 20);
    expect(counter.isBlocked('new', now + 20)).toBe(true);
  });

  it('does not track a new key when every entry is paused', () => {
    const counter = new FailureCounter(rule, 1);
    counter.fail('paused', now);
    counter.fail('paused', now);
    counter.fail('new', now);
    counter.fail('new', now);
    expect(counter.isBlocked('paused', now)).toBe(true);
    expect(counter.isBlocked('new', now)).toBe(false);
  });
});
