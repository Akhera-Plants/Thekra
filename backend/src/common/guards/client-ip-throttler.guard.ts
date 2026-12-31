import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  DEFAULT_IPV6_SUBNET_PREFIX,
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

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

function header(req: Record<string, unknown>, name: string): string | undefined {
  const value = (req['headers'] as Record<string, string | string[] | undefined> | undefined)?.[name];
  return typeof value === 'string' ? value : undefined;
}

/** The caller's IP for rate limits: the visitor's when the site's handler vouches for it, else the socket's. */
@Injectable()
export class ClientIpResolver {
  private readonly proxySecret: Buffer | null;

  constructor(config: ConfigService) {
    const secret = config.get<string>('AUTH_PROXY_SECRET')?.trim();
    this.proxySecret = secret ? digest(secret) : null;
  }

  private readonly logger = new Logger(ClientIpResolver.name);
  private warned = false;

  /** The vouched-for visitor IP, or null when the request did not come through the site's handlers. */
  forwarded(req: Record<string, unknown>): string | null {
    const sent = header(req, PROXY_SECRET_HEADER);
    if (!this.proxySecret || !sent || !timingSafeEqual(digest(sent), this.proxySecret)) {
      if (header(req, CLIENT_IP_HEADER) !== undefined) this.warnOnce(!this.proxySecret ? 'unset here' : sent ? 'different here' : 'not sent');
      return null;
    }
    const ip = header(req, CLIENT_IP_HEADER)?.trim();
    return ip && isIP(ip) ? ip : null;
  }

  /**
   * A visitor address came without a matching secret: AUTH_PROXY_SECRET is set on one project only (or differs), and
   * every sign-in through the site shares one limit. Said once per instance, so the logs show it without flooding.
   */
  private warnOnce(why: string): void {
    if (this.warned) return;
    this.warned = true;
    this.logger.warn(`${CLIENT_IP_HEADER} ignored: AUTH_PROXY_SECRET is ${why}. Set the same value on the site and the API.`);
  }

  resolve(req: Record<string, unknown>, ipv6SubnetPrefix = DEFAULT_IPV6_SUBNET_PREFIX): string {
    const ip = this.forwarded(req) ?? (typeof req['ip'] === 'string' ? req['ip'] : '');
    return ip ? normalizeIp(ip, ipv6SubnetPrefix) : '';
  }
}

@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly clientIp: ClientIpResolver,
  ) {
    super(options, storageService, reflector);
  }

  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    if (this.clientIp.forwarded(req)) return this.clientIp.resolve(req, this.ipv6SubnetPrefix);
    return super.getTracker(req);
  }
}
