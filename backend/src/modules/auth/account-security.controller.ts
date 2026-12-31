import { Body, Controller, Get, Header, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, type JwtPayload } from '../../common/decorators/current-user.decorator.js';
import { ClientIpResolver } from '../../common/guards/client-ip-throttler.guard.js';
import { PRIVATE_CACHE_HEADER } from '../../common/http/public-cache.js';
import { AccountSecurityService } from './account-security.service.js';
import { AUTH_THROTTLE, MEMBER_THROTTLE } from './auth.controller.js';
import { ChangeEmailDto, ChangePasswordDto, ForgotPasswordDto, LinkTokenDto, ResetPasswordDto } from './dto/account-security.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

/** Requests that send a message: 5 per 15 minutes per IP, on top of the limits per account (AccountTokenStore). */
const MAIL_THROTTLE = { default: { limit: 5, ttl: 15 * 60_000 } };

/** Account safety (round 10). Links act only by POST, after a press: mail scanners open links. */
@Controller('auth')
@Throttle(AUTH_THROTTLE)
export class AccountSecurityController {
  constructor(
    private readonly security: AccountSecurityService,
    private readonly clientIp: ClientIpResolver,
  ) {}

  /** GET /v1/auth/config — whether links by e-mail are available. */
  @Get('config')
  @Throttle(MEMBER_THROTTLE)
  @Header('Cache-Control', PRIVATE_CACHE_HEADER)
  config() {
    return { data: this.security.config() };
  }

  /** GET /v1/auth/security — the address, whether it is confirmed, and the signed-in devices. */
  @Get('security')
  @UseGuards(JwtAuthGuard)
  @Throttle(MEMBER_THROTTLE)
  @Header('Cache-Control', PRIVATE_CACHE_HEADER)
  async overview(@CurrentUser() user: JwtPayload) {
    return { data: await this.security.overview(user.sub, user.fam) };
  }

  /** POST /v1/auth/password/forgot — always 204: it never says whether the address has an account. */
  @Post('password/forgot')
  @Throttle(MAIL_THROTTLE)
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<void> {
    await this.security.forgotPassword(dto.email);
  }

  /** POST /v1/auth/password/reset */
  @Post('password/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Record<string, unknown>): Promise<void> {
    await this.security.resetPassword(dto.token, dto.newPassword, this.clientIp.resolve(req));
  }

  /** POST /v1/auth/password/change — answers with the caller's new session; every other one is ended. */
  @Post('password/change')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', PRIVATE_CACHE_HEADER)
  async changePassword(@CurrentUser() user: JwtPayload, @Body() dto: ChangePasswordDto, @Req() req: Record<string, unknown>) {
    return { data: await this.security.changePassword(user.sub, dto.currentPassword, dto.newPassword, this.clientIp.resolve(req)) };
  }

  /** POST /v1/auth/email/verification — sends the confirmation link again. */
  @Post('email/verification')
  @UseGuards(JwtAuthGuard)
  @Throttle(MAIL_THROTTLE)
  @HttpCode(HttpStatus.NO_CONTENT)
  async resendVerification(@CurrentUser() user: JwtPayload): Promise<void> {
    await this.security.resendVerification(user.sub);
  }

  /** POST /v1/auth/email/confirm — the link of a first confirmation or of a change of address. */
  @Post('email/confirm')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', PRIVATE_CACHE_HEADER)
  async confirmEmail(@Body() dto: LinkTokenDto) {
    return { data: await this.security.confirmEmail(dto.token) };
  }

  /** POST /v1/auth/email/change — 204 also when the new address belongs to another account. */
  @Post('email/change')
  @UseGuards(JwtAuthGuard)
  @Throttle(MAIL_THROTTLE)
  @HttpCode(HttpStatus.NO_CONTENT)
  async changeEmail(@CurrentUser() user: JwtPayload, @Body() dto: ChangeEmailDto, @Req() req: Record<string, unknown>): Promise<void> {
    await this.security.requestEmailChange(user.sub, dto.currentPassword, dto.newEmail, this.clientIp.resolve(req));
  }

  /** POST /v1/auth/email/restore — «لم أكن أنا». Answers with the token that chooses the new password. */
  @Post('email/restore')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', PRIVATE_CACHE_HEADER)
  async restoreEmail(@Body() dto: LinkTokenDto) {
    return { data: await this.security.restoreEmail(dto.token) };
  }

  /** POST /v1/auth/sessions/end-others */
  @Post('sessions/end-others')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async endOtherSessions(@CurrentUser() user: JwtPayload): Promise<void> {
    await this.security.endOtherSessions(user.sub, user.fam);
  }
}
