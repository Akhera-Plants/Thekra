import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { EnvironmentVariables } from '../../../config/env.validation.js';
import type { JwtPayload } from '../../../common/decorators/current-user.decorator.js';
import { PrismaService } from '../../../prisma/prisma.service.js';

/**
 * 'jwt' strategy — validates access tokens.
 * Payload shape: { sub: userId, email, role }.
 * Used by JwtAuthGuard and OptionalJwtAuthGuard.
 *
 * Round 10: the token's version is compared with the account's (one read by primary key), so when the sessions are ended
 * a stolen device loses its access at once instead of when its access token expires. A device that stays signed in gets
 * 401 once and refreshes.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService<EnvironmentVariables>,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        config.get<string>('JWT_ACCESS_SECRET') ??
        'thekra-access-secret-change-in-production',
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload | null> {
    const account = await this.prisma.user.findUnique({ where: { id: payload.sub }, select: { tokenVersion: true } });
    if (!account || account.tokenVersion !== (payload.ver ?? 0)) return null;
    // Return value is set on request.user by Passport.
    return { sub: payload.sub, email: payload.email, role: payload.role, ver: payload.ver, fam: payload.fam };
  }
}
