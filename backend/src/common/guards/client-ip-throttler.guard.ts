import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { type ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  normalizeIp,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from '@nestjs/throttler';

/**
 * The site's `/api/auth/*` route handlers call this API from a Vercel function, so every visitor arrives
 * from the function's address and they all shared one rate-limit bucket. The handlers send the visitor's
 * address in CLIENT_IP_HEADER together with AUTH_PROXY_SECRET; the address is used only when the secret
 * matches, so a caller cannot pick its own bucket by sending the header itself.
 */
export const CLIENT_IP_HEADER = 'x-thekra-client-ip';
export const PROXY_SECRET_HEADER = 'x-thekra-proxy-secret';

/** Second limit on sign-in, per email: guessing spread over many addresses still stops. */
export const ACCOUNT_THROTTLER = 'account';
export const ACCOUNT_THROTTLE = { name: ACCOUNT_THROTTLER, ttl: 15 * 60_000, limit: 10 };

const ACCOUNT_THROTTLED = 'thekra:account-throttled';

/** Puts a route under the per-email limit (ACCOUNT_THROTTLE); the body's `email` is the key. */
export const ThrottleByAccount = () => SetMetadata(ACCOUNT_THROTTLED, true);

export function isAccountThrottled(context: ExecutionContext): boolean {
  return Reflect.getMetadata(ACCOUNT_THROTTLED, context.getHandler()) === true;
}

export function accountTracker(req: Record<string, unknown>): string {
  const body = req['body'] as { email?: unknown } | undefined;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  return `email:${email}`;
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

function header(req: Record<string, unknown>, name: string): string | undefined {
  const value = (req['headers'] as Record<string, string | string[] | undefined> | undefined)?.[name];
  return typeof value === 'string' ? value : undefined;
}

@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  private readonly proxySecret: Buffer | null;

  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    config: ConfigService,
  ) {
    super(options, storageService, reflector);
    const secret = config.get<string>('AUTH_PROXY_SECRET')?.trim();
    this.proxySecret = secret ? digest(secret) : null;
  }

  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const forwarded = this.trustedClientIp(req);
    if (forwarded) return normalizeIp(forwarded, this.ipv6SubnetPrefix);
    return super.getTracker(req);
  }

  private trustedClientIp(req: Record<string, unknown>): string | null {
    if (!this.proxySecret) return null;
    const sent = header(req, PROXY_SECRET_HEADER);
    if (!sent || !timingSafeEqual(digest(sent), this.proxySecret)) return null;
    const ip = header(req, CLIENT_IP_HEADER)?.trim();
    return ip && isIP(ip) ? ip : null;
  }
}
