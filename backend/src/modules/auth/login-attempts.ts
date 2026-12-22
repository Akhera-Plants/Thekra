import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

interface FailureRule {
  /** Wrong passwords within `windowMs` before sign-in pauses for `blockMs`. */
  limit: number;
  windowMs: number;
  blockMs: number;
}

/** One email from one address: strict, as a guesser on one address is plainly one person. */
export const PER_ADDRESS_RULE: FailureRule = { limit: 10, windowMs: 15 * 60_000, blockMs: 15 * 60_000 };
/** One email from any address: high limit and a short pause, so guessing spread over many addresses slows to about
 * one try per 5 minutes without locking the member out for long. */
export const PER_EMAIL_RULE: FailureRule = { limit: 50, windowMs: 60 * 60_000, blockMs: 5 * 60_000 };
const MAX_TRACKED = 10_000;

interface Entry {
  count: number;
  resetAt: number;
  blockedUntil: number;
}

/** Failed attempts under one rule, kept in this instance's memory like the rate limiter (أ-12). */
class FailureCounter {
  private readonly entries = new Map<string, Entry>();

  constructor(private readonly rule: FailureRule) {}

  isBlocked(key: string, now: number): boolean {
    const entry = this.entries.get(key);
    if (entry && entry.resetAt <= now && entry.blockedUntil <= now) this.entries.delete(key);
    return (entry?.blockedUntil ?? 0) > now;
  }

  fail(key: string, now: number): void {
    let entry = this.entries.get(key);
    if (!entry || entry.resetAt <= now) {
      this.makeRoom(now);
      entry = { count: 0, resetAt: now + this.rule.windowMs, blockedUntil: entry?.blockedUntil ?? 0 };
      this.entries.set(key, entry);
    }
    entry.count += 1;
    if (entry.count >= this.rule.limit) entry.blockedUntil = now + this.rule.blockMs;
  }

  clear(key: string): void {
    this.entries.delete(key);
  }

  private makeRoom(now: number): void {
    if (this.entries.size < MAX_TRACKED) return;
    for (const [key, entry] of this.entries) if (entry.resetAt <= now && entry.blockedUntil <= now) this.entries.delete(key);
    if (this.entries.size >= MAX_TRACKED) this.entries.delete(this.entries.keys().next().value!);
  }
}

/**
 * Second sign-in limit, on top of 5 requests a minute per address (round 9, W1-1). Only wrong passwords count and a
 * successful sign-in clears both counts. The trade-off: a count per email alone let anyone lock a member out with ten
 * wrong passwords, and a count per email and address alone let guessing spread over many addresses run freely. So the
 * strict count is per email and address (someone else's address never locks the member out), and a much looser count
 * per email only slows guessing from many addresses with short pauses. No CAPTCHA: it would add a dependency.
 */
@Injectable()
export class LoginAttempts {
  private readonly perAddress = new FailureCounter(PER_ADDRESS_RULE);
  private readonly perEmail = new FailureCounter(PER_EMAIL_RULE);

  /** Throws 429 while this email is paused, from this address or from everywhere. */
  assertOpen(email: unknown, clientIp: string, now = Date.now()): void {
    const keys = keysOf(email, clientIp);
    if (this.perAddress.isBlocked(keys.address, now) || this.perEmail.isBlocked(keys.email, now)) {
      throw new HttpException(
        { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many wrong passwords; try again later.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  recordFailure(email: unknown, clientIp: string, now = Date.now()): void {
    const keys = keysOf(email, clientIp);
    this.perAddress.fail(keys.address, now);
    this.perEmail.fail(keys.email, now);
  }

  recordSuccess(email: unknown, clientIp: string): void {
    const keys = keysOf(email, clientIp);
    this.perAddress.clear(keys.address);
    this.perEmail.clear(keys.email);
  }
}

function keysOf(email: unknown, clientIp: string): { address: string; email: string } {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  return { address: `${normalized}|${clientIp}`, email: normalized };
}
