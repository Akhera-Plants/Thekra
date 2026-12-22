import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

export interface FailureRule {
  /** Wrong passwords within `windowMs` before sign-in pauses for `blockMs`. */
  limit: number;
  windowMs: number;
  blockMs: number;
}

/** One email from one address: strict, as a guesser on one address is plainly one person. */
export const PER_ADDRESS_RULE: FailureRule = { limit: 10, windowMs: 15 * 60_000, blockMs: 15 * 60_000 };
/** One email from any address: a high limit, then a 15-minute pause that the member's known addresses skip. Each pause
 * needs 50 new failures, so guessing spread over many addresses slows to about 50 tries per quarter hour. */
export const PER_EMAIL_RULE: FailureRule = { limit: 50, windowMs: 60 * 60_000, blockMs: 15 * 60_000 };
/** Entries per counter; beyond it the entry nearest its end is forgotten, never one that is paused. */
export const MAX_TRACKED = 10_000;
/** Addresses per email that signed in successfully, remembered so the per-email pause does not stop the member there. */
const KNOWN_ADDRESSES_PER_EMAIL = 5;

interface Entry {
  count: number;
  resetAt: number;
  blockedUntil: number;
}

/** Failed attempts under one rule, kept in this instance's memory like the rate limiter (أ-12). */
export class FailureCounter {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly rule: FailureRule,
    private readonly capacity = MAX_TRACKED,
  ) {}

  isBlocked(key: string, now: number): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    if (entry.resetAt <= now && entry.blockedUntil <= now) this.entries.delete(key);
    return entry.blockedUntil > now;
  }

  fail(key: string, now: number): void {
    let entry = this.entries.get(key);
    if (!entry) {
      if (!this.makeRoom(now)) return;
      entry = { count: 0, resetAt: now + this.rule.windowMs, blockedUntil: 0 };
      this.entries.set(key, entry);
    } else if (entry.resetAt <= now) {
      entry.count = 0;
      entry.resetAt = now + this.rule.windowMs;
    }
    entry.count += 1;
    if (entry.count >= this.rule.limit) {
      // Each pause needs a full limit of new failures: one more wrong password after it does not pause again.
      entry.blockedUntil = now + this.rule.blockMs;
      entry.count = 0;
      entry.resetAt = now + this.rule.windowMs;
    }
  }

  clear(key: string): void {
    this.entries.delete(key);
  }

  /** False when every entry is paused: the new key is then not tracked rather than freeing a pause early. */
  private makeRoom(now: number): boolean {
    if (this.entries.size < this.capacity) return true;
    let nearest: [string, number] | null = null;
    for (const [key, entry] of this.entries) {
      if (entry.blockedUntil > now) continue;
      if (entry.resetAt <= now) {
        this.entries.delete(key);
        return true;
      }
      if (!nearest || entry.resetAt < nearest[1]) nearest = [key, entry.resetAt];
    }
    if (!nearest) return false;
    this.entries.delete(nearest[0]);
    return true;
  }
}

/**
 * Second sign-in limit, on top of 5 requests a minute per address (round 9, W1-1). Only wrong passwords count and a
 * successful sign-in clears both counts. The trade-off: a count per email alone let anyone lock a member out with ten
 * wrong passwords, and a count per email and address alone let guessing spread over many addresses run freely. So the
 * strict count is per email and address (someone else's address never locks the member out), and a much looser count
 * per email only slows guessing from many addresses with short pauses, and never applies on an address the member
 * signed in from before. No CAPTCHA: it would add a dependency. All of it lives in this instance's memory: on Vercel
 * each function instance counts on its own (shared storage such as Redis would add a dependency).
 */
@Injectable()
export class LoginAttempts {
  private readonly perAddress = new FailureCounter(PER_ADDRESS_RULE);
  private readonly perEmail = new FailureCounter(PER_EMAIL_RULE);
  /** email → addresses it signed in from (most recent last); the per-email pause does not apply there. */
  private readonly knownAddresses = new Map<string, string[]>();

  /** Throws 429 while this email is paused on this address, or everywhere except the member's known addresses. */
  assertOpen(email: unknown, clientIp: string, now = Date.now()): void {
    const keys = keysOf(email, clientIp);
    const emailPaused = this.perEmail.isBlocked(keys.email, now) && !this.isKnown(keys.email, clientIp);
    if (this.perAddress.isBlocked(keys.address, now) || emailPaused) {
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
    this.remember(keys.email, clientIp);
  }

  private isKnown(email: string, clientIp: string): boolean {
    return clientIp !== '' && (this.knownAddresses.get(email)?.includes(clientIp) ?? false);
  }

  private remember(email: string, clientIp: string): void {
    if (!clientIp) return;
    const addresses = (this.knownAddresses.get(email) ?? []).filter((ip) => ip !== clientIp);
    addresses.push(clientIp);
    this.knownAddresses.delete(email);
    if (this.knownAddresses.size >= MAX_TRACKED) this.knownAddresses.delete(this.knownAddresses.keys().next().value!);
    this.knownAddresses.set(email, addresses.slice(-KNOWN_ADDRESSES_PER_EMAIL));
  }
}

function keysOf(email: unknown, clientIp: string): { address: string; email: string } {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  return { address: `${normalized}|${clientIp}`, email: normalized };
}
