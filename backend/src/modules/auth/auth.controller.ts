import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, type JwtPayload } from '../../common/decorators/current-user.decorator.js';
import { ClientIpResolver } from '../../common/guards/client-ip-throttler.guard.js';
import { PRIVATE_CACHE_HEADER } from '../../common/http/public-cache.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AccountSecurityService } from './account-security.service.js';
import { AccountService } from './account.service.js';
import { AuthService } from './auth.service.js';
import { DeleteAccountDto } from './dto/delete-account.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from './guards/optional-jwt-auth.guard.js';
import { LogoutDto } from './dto/logout.dto.js';
import { LoginAttempts } from './login-attempts.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { RegisterDto } from './dto/register.dto.js';

/**
 * 5 requests per minute per IP on /auth/* (password guessing, sign-up spam).
 * Enforced by the global ClientIpThrottlerGuard (APP_GUARD in AppModule), which
 * keys on the visitor's IP even when the site's route handlers make the call.
 */
export const AUTH_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

/**
 * Refresh is looser: the Next.js /api/auth/refresh route calls it on every full
 * page load of a signed-in admin, and it already needs a valid signed token.
 */
const REFRESH_THROTTLE = { default: { limit: 30, ttl: 60_000 } };

/**
 * Signed-in reads (`me`, `logout`) already need a valid token, and the site and the app call `me` on every page load.
 * The 5-a-minute login limit made quick navigation fail and sent members back to the login page (owner round 5, O-07).
 */
export const MEMBER_THROTTLE = { default: { limit: 120, ttl: 60_000 } };

@Controller('auth')
@Throttle(AUTH_THROTTLE)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly accountService: AccountService,
    private readonly security: AccountSecurityService,
    private readonly prisma: PrismaService,
    private readonly loginAttempts: LoginAttempts,
    private readonly clientIp: ClientIpResolver,
  ) {}

  /** #19 POST /v1/auth/register */
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterDto) {
    const result = await this.authService.register(dto);
    await this.security.sendFirstVerification(result.user);
    return { data: result };
  }

  /** #20 POST /v1/auth/login */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Req() req: Record<string, unknown>) {
    const clientIp = this.clientIp.resolve(req);
    this.loginAttempts.assertOpen(dto.email, clientIp);
    try {
      const result = await this.authService.login(dto);
      this.loginAttempts.recordSuccess(dto.email, clientIp);
      return { data: result };
    } catch (error) {
      if (error instanceof UnauthorizedException) this.loginAttempts.recordFailure(dto.email, clientIp);
      throw error;
    }
  }

  /** #21 POST /v1/auth/refresh */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle(REFRESH_THROTTLE)
  async refresh(@Body() dto: RefreshTokenDto) {
    const tokens = await this.authService.refresh(dto.refreshToken);
    return { data: tokens };
  }

  /** #22 GET /v1/auth/me */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @Throttle(MEMBER_THROTTLE)
  async me(@CurrentUser() user: JwtPayload) {
    const [dbUser, favoriteCount] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: user.sub } }),
      this.prisma.favorite.count({ where: { userId: user.sub } }),
    ]);
    return {
      data: {
        id: dbUser.id,
        email: dbUser.email,
        displayName: dbUser.displayName,
        role: dbUser.role,
        favoriteCount,
        createdAt: dbUser.createdAt,
      },
    };
  }

  /** #82 GET /v1/auth/me/export — everything stored for the account, as JSON. */
  @Get('me/export')
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', PRIVATE_CACHE_HEADER)
  @Header('Content-Disposition', 'attachment; filename="thekra-export.json"')
  async exportMe(@CurrentUser() user: JwtPayload) {
    return { data: await this.accountService.exportAccount(user.sub) };
  }

  /** #83 DELETE /v1/auth/me — re-enter the password; favorites and the practice store cascade. */
  @Delete('me')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteMe(@CurrentUser() user: JwtPayload, @Body() dto: DeleteAccountDto): Promise<void> {
    await this.accountService.deleteAccount(user.sub, dto.password);
  }

  /**
   * #23 POST /v1/auth/logout
   *
   * Revokes the session's refresh tokens (round 9, W1-4): the family named by the access token (the app) or by the
   * refresh token in the body (the site's route handler, which holds the cookie). Always 204, so a stale session
   * still signs out on the client.
   */
  @Post('logout')
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle(MEMBER_THROTTLE)
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@CurrentUser() user: JwtPayload | undefined, @Body() dto: LogoutDto): Promise<void> {
    await this.authService.logout(user?.fam, dto.refreshToken);
  }
}
