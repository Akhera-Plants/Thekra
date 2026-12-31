import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/**
 * JWT payload shape stored on `request.user` by JwtStrategy / OptionalJwtAuthGuard.
 */
export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  /** Round 9 (W1-4): the user's tokenVersion when the access token was issued; absent on older tokens. */
  ver?: number;
  /** Round 9 (W1-4): the refresh-token family of the session, so logout can revoke it. */
  fam?: string;
}

/**
 * Parameter decorator that extracts the typed JWT payload from `request.user`.
 * Services never read `req.user` directly — they accept `@CurrentUser()` only.
 *
 * Usage:
 *   @Get('me')
 *   @UseGuards(JwtAuthGuard)
 *   me(@CurrentUser() user: JwtPayload) { ... }
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload | undefined => {
    const req = ctx.switchToHttp().getRequest<Request & { user?: JwtPayload }>();
    return req.user;
  },
);
