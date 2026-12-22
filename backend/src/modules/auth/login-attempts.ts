import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

/** Wrong passwords for one email from one address before sign-in pauses there, and for how long. */
export const LOGIN_FAILURE_LIMIT = 10;
export const LOGIN_FAILURE_WINDOW_MS = 15 * 60_000;
const MAX_TRACKED = 10_000;

/**
 * Second sign-in limit, on top of 5 a minute per address: wrong passwords per email AND address. Only failures
 * count and a success clears them, so wrong attempts from someone else's address never lock the member out of
 * their own account (round 9, W1-1). Kept in this instance's memory, like the rate limiter (أ-12).
 */
@Injectable()
export class LoginAttempts {
  private readonly failures = new Map<string, { count: number; resetAt: number }>();

  keyOf(email: unknown, clientIp: string): string {
    const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
    return `${normalized}|${clientIp}`;
  }

  /** Throws 429 while this email has had too many wrong passwords from this address. */
  assertOpen(key: string, now = Date.now()): void {
    const entry = this.failures.get(key);
    if (!entry) return;
    if (entry.resetAt <= now) {
      this.failures.delete(key);
      return;
    }
    if (entry.count >= LOGIN_FAILURE_LIMIT) {
      throw new HttpException(
        { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many wrong passwords; try again later.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  recordFailure(key: string, now = Date.now()): void {
    const entry = this.failures.get(key);
    if (entry && entry.resetAt > now) {
      entry.count += 1;
      return;
    }
    if (this.failures.size >= MAX_TRACKED) this.forgetExpired(now);
    if (this.failures.size >= MAX_TRACKED) this.failures.delete(this.failures.keys().next().value!);
    this.failures.set(key, { count: 1, resetAt: now + LOGIN_FAILURE_WINDOW_MS });
  }

  clear(key: string): void {
    this.failures.delete(key);
  }

  private forgetExpired(now: number): void {
    for (const [key, entry] of this.failures) if (entry.resetAt <= now) this.failures.delete(key);
  }
}
