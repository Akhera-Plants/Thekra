import type { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

/**
 * Requests per minute for the global throttler (owner's decision, 2026-12-31). An admin gets more: the curation
 * screens count one facet per request, and the flags queue alone sends one per source. Routes with their own
 * @Throttle() (sign-in, reports, circles) keep their stricter limit.
 */
export const REQUEST_LIMIT_PER_MINUTE = { admin: 300, other: 200 } as const;

/**
 * The throttler runs before the route's JwtAuthGuard, so the role is read here from the bearer access token. A
 * missing, expired or forged token counts as an ordinary visitor.
 */
export function requestLimitByRole(accessSecret: string) {
  const jwt = new JwtService({ secret: accessSecret });
  return (context: ExecutionContext): number => {
    const header = context.switchToHttp().getRequest<Request>().headers.authorization;
    if (!header?.startsWith('Bearer ')) return REQUEST_LIMIT_PER_MINUTE.other;
    try {
      const payload = jwt.verify<{ role?: string }>(header.slice('Bearer '.length));
      return payload.role === 'ADMIN' ? REQUEST_LIMIT_PER_MINUTE.admin : REQUEST_LIMIT_PER_MINUTE.other;
    } catch {
      return REQUEST_LIMIT_PER_MINUTE.other;
    }
  };
}
