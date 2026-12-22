import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator.js';
import type { JwtPayload } from '../../../common/decorators/current-user.decorator.js';
import { PrismaService } from '../../../prisma/prisma.service.js';

/**
 * Checks that the authenticated user's role is in the @Roles() list.
 * Must always be composed AFTER JwtAuthGuard (which sets request.user).
 *
 * Usage:
 *   @UseGuards(JwtAuthGuard, RolesGuard)
 *   @Roles('ADMIN')
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: JwtPayload }>();
    const user = req.user;

    // Round 9 (W1-4): the role and tokenVersion are read from the account, not trusted from the token, so a deleted
    // account, a removed role or a token family caught being reused stops working here at once.
    const account = user
      ? await this.prisma.user.findUnique({ where: { id: user.sub }, select: { role: true, tokenVersion: true } })
      : null;
    if (user && (!account || (user.ver ?? 0) !== account.tokenVersion)) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Session is no longer valid' });
    }

    if (!account || !requiredRoles.includes(account.role)) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Insufficient role for this resource',
      });
    }
    return true;
  }
}
