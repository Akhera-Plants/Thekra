import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, type User } from '@prisma/client';
import { verify as argon2verify } from 'argon2';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MAIL_CONFIG } from '../mail/mail.constants.js';
import type { MailConfig } from '../mail/mail-config.js';
import { MailTransport, type MailMessage } from '../mail/mail-transport.js';
import { PushService } from '../push/push.service.js';
import { UsersService } from '../users/users.service.js';
import { accountEmail } from './account-emails.js';
import { AccountTokenStore, linkProblem } from './account-token.store.js';
import { AuthService, type TokenPair } from './auth.service.js';
import { LoginAttempts } from './login-attempts.js';
import { DUMMY_PASSWORD_HASH, hashPassword } from './password-hash.js';
import { RefreshTokenStore } from './refresh-token.store.js';

/**
 * Answers that must not tell whether an address has an account take at least this long, longer than a normal send, so
 * the time says nothing either.
 */
export const EVEN_ANSWER_MS = 1_500;

/**
 * Confirmation messages a day for everyone together. The provider's free plan sends 300 a day, and anyone can start a
 * sign-up with any address: past this number new accounts are created without the message (they can ask for it from
 * the settings), so the rest of the day's messages stay for recovering accounts.
 */
export const VERIFY_MESSAGES_PER_DAY = 200;

export interface AccountSecurityOverview {
  emailEnabled: boolean;
  email: string;
  emailVerified: boolean;
  pendingEmail: string | null;
  sessions: { lastUsedAt: Date; current: boolean }[];
}

/** The account's safety cycle (round 10): confirm the address, recover, change password or address, «لم أكن أنا». */
@Injectable()
export class AccountSecurityService {
  private readonly logger = new Logger(AccountSecurityService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly auth: AuthService,
    private readonly tokens: AccountTokenStore,
    private readonly refreshTokens: RefreshTokenStore,
    private readonly loginAttempts: LoginAttempts,
    private readonly push: PushService,
    private readonly mail: MailTransport,
    @Inject(MAIL_CONFIG) private readonly mailConfig: MailConfig,
  ) {}

  /** Read by the site and the app: with e-mail off they hide what needs it. */
  config(): { emailEnabled: boolean } {
    return { emailEnabled: this.mail.enabled };
  }

  async overview(userId: string, currentFamily: string | undefined): Promise<AccountSecurityOverview> {
    const [user, pendingEmail, sessions] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, emailVerifiedAt: true } }),
      this.tokens.pendingEmail(userId),
      this.refreshTokens.activeSessions(userId),
    ]);
    return {
      ...this.config(),
      email: user.email,
      emailVerified: user.emailVerifiedAt !== null,
      pendingEmail,
      sessions: sessions.map(({ familyId, lastUsedAt }) => ({ lastUsedAt, current: familyId === currentFamily })),
    };
  }

  // ── The address ───────────────────────────────────────────────────────────

  /** After sign-up: never fails the sign-up. */
  async sendFirstVerification(user: Pick<User, 'id' | 'email'>): Promise<void> {
    if (!this.mail.enabled) return;
    if ((await this.tokens.countLastDay('VERIFY_EMAIL')) >= VERIFY_MESSAGES_PER_DAY) {
      this.logger.warn('Daily confirmation messages used up; a new account was created without one');
      return;
    }
    await this.trySend('verify', () => this.sendVerification(user));
  }

  async resendVerification(userId: string): Promise<void> {
    this.assertMailEnabled();
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.emailVerifiedAt) return;
    if (!(await this.tokens.mayIssue(userId, 'VERIFY_EMAIL'))) throw tooManyMessages();
    await this.sendOrFail('verify', () => this.sendVerification(user));
  }

  /**
   * Asks to move the account to another address. The current address is told first, with «لم أكن أنا»: without that
   * message nothing starts. The answer is the same when the new address belongs to another account.
   */
  async requestEmailChange(userId: string, password: string, rawEmail: string, clientIp: string): Promise<void> {
    this.assertMailEnabled();
    const user = await this.verifiedByPassword(userId, password, clientIp);
    const newEmail = normalizeEmail(rawEmail);
    if (newEmail === user.email) throw new BadRequestException({ code: 'EMAIL_UNCHANGED', message: 'This is already the account email.' });
    if (!(await this.tokens.mayIssue(userId, 'RESTORE_EMAIL'))) throw tooManyMessages();
    await evenly(async () => {
      await this.sendOrFail('emailChangeRequested', () => this.sendRestoreLink('emailChangeRequested', userId, user.email));
      if (await this.users.isEmailHeld(newEmail, userId)) return;
      await this.sendOrFail('confirmNewEmail', () =>
        this.sendLink('CHANGE_EMAIL', userId, newEmail, (token) => accountEmail('confirmNewEmail', newEmail, this.mailConfig.siteUrl, token)),
      );
    });
  }

  /** A press on «أكّد بريدي»: proves the current address, or moves the account to the new one. */
  async confirmEmail(token: string, now = new Date()): Promise<{ email: string; changed: boolean }> {
    const link = await this.tokens.check(token, ['VERIFY_EMAIL', 'CHANGE_EMAIL'], now);
    const changed = link.purpose === 'CHANGE_EMAIL';
    if (changed && (await this.users.isEmailHeld(link.email, link.userId, now))) throw emailTaken();
    const oldEmail = await this.prisma
      .$transaction(async (tx) => {
        await this.tokens.spend(tx, link, now);
        const user = await tx.user.findUniqueOrThrow({ where: { id: link.userId } });
        if (!changed && user.email !== link.email) throw linkProblem('LINK_REPLACED');
        await tx.user.update({ where: { id: user.id }, data: { email: link.email, emailVerifiedAt: now } });
        // Links to the old address must not act on the account any more.
        if (changed) await this.tokens.replace(tx, { userId: user.id, purpose: { not: 'RESTORE_EMAIL' } }, now);
        return user.email;
      })
      .catch(rethrowTaken);
    if (changed) await this.trySend('emailChanged', () => this.sendRestoreLink('emailChanged', link.userId, oldEmail));
    return { email: link.email, changed };
  }

  /**
   * «لم أكن أنا»: puts the old address back (or stops the change), signs every device out, and removes the password,
   * which whoever asked for the change knew. Answers with a reset token, so the owner chooses a new password at once;
   * if they leave the page, «نسيت كلمة المرور» works for the restored address.
   */
  async restoreEmail(token: string, now = new Date()): Promise<{ resetToken: string }> {
    const link = await this.tokens.check(token, ['RESTORE_EMAIL'], now);
    await this.prisma
      .$transaction(async (tx) => {
        await this.tokens.spend(tx, link, now);
        await tx.user.update({
          where: { id: link.userId },
          data: { email: link.email, emailVerifiedAt: now, passwordHash: null },
        });
        // Older restore links stay: they belong to an address the account had before this one.
        await this.tokens.replace(
          tx,
          { userId: link.userId, OR: [{ purpose: { not: 'RESTORE_EMAIL' } }, { email: link.email }, { createdAt: { gte: link.createdAt } }] },
          now,
        );
        await this.endSessions(tx, link.userId, undefined, now);
      })
      .catch(rethrowTaken);
    await this.afterSessionsEnded(link.userId, undefined);
    return { resetToken: await this.tokens.issue(link.userId, 'RESET_PASSWORD', link.email) };
  }

  // ── The password ──────────────────────────────────────────────────────────

  /** Same answer and about the same time whether the address has an account, was asked too often, or the send failed. */
  async forgotPassword(rawEmail: string): Promise<void> {
    this.assertMailEnabled();
    await evenly(async () => {
      const user = await this.users.findByEmail(normalizeEmail(rawEmail));
      if (!user || !(await this.tokens.mayIssue(user.id, 'RESET_PASSWORD'))) return;
      await this.trySend('reset', () =>
        this.sendLink('RESET_PASSWORD', user.id, user.email, (token) => accountEmail('reset', user.email, this.mailConfig.siteUrl, token)),
      );
    });
  }

  /** Spends a reset link: the new password, every session ended, and the address proved (the link arrived there). */
  async resetPassword(token: string, newPassword: string, clientIp: string, now = new Date()): Promise<void> {
    const link = await this.tokens.check(token, ['RESET_PASSWORD'], now);
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.$transaction(async (tx) => {
      await this.tokens.spend(tx, link, now);
      await tx.user.update({ where: { id: link.userId }, data: { passwordHash, emailVerifiedAt: now } });
      await this.tokens.replace(tx, { userId: link.userId, purpose: { not: 'RESTORE_EMAIL' } }, now);
      await this.endSessions(tx, link.userId, undefined, now);
    });
    await this.afterSessionsEnded(link.userId, undefined);
    // The owner proved the address, so earlier wrong guesses no longer hold their sign-in back.
    this.loginAttempts.recordSuccess(link.email, clientIp);
    await this.tellPasswordChanged(link.email);
  }

  /** Ends every session and starts a new one for the device that changed the password. */
  async changePassword(userId: string, currentPassword: string, newPassword: string, clientIp: string, now = new Date()): Promise<TokenPair> {
    const { email } = await this.verifiedByPassword(userId, currentPassword, clientIp);
    const passwordHash = await hashPassword(newPassword);
    const user = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await this.tokens.replace(tx, { userId, purpose: { in: ['RESET_PASSWORD', 'CHANGE_EMAIL'] } }, now);
      await this.endSessions(tx, userId, undefined, now);
      return tx.user.findUniqueOrThrow({ where: { id: userId } });
    });
    await this.afterSessionsEnded(userId, undefined);
    const session = await this.auth.startSession(user);
    await this.tellPasswordChanged(email);
    return session;
  }

  // ── The devices ───────────────────────────────────────────────────────────

  /** Signs every other device out; the caller's own session gets 401 once and refreshes. */
  async endOtherSessions(userId: string, currentFamily: string | undefined, now = new Date()): Promise<void> {
    await this.prisma.$transaction((tx) => this.endSessions(tx, userId, currentFamily, now));
    await this.afterSessionsEnded(userId, currentFamily);
  }

  // ── Internal helpers ──────────────────────────────────────────────────────

  private async endSessions(tx: Prisma.TransactionClient, userId: string, keepFamily: string | undefined, now: Date): Promise<void> {
    await tx.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 }, sessionsEndedAt: now } });
    await this.refreshTokens.revokeAll(userId, keepFamily, now, tx);
  }

  /**
   * After the new tokenVersion is committed, once more: a refresh that ran during the transaction may have added a
   * token the first pass did not see (AuthService.refresh checks the version after it issues, and covers the rest).
   */
  private async afterSessionsEnded(userId: string, keepFamily: string | undefined): Promise<void> {
    await this.refreshTokens.revokeAll(userId, keepFamily);
    await this.push.forgetBrowsers(userId);
  }

  private async verifiedByPassword(userId: string, password: string, clientIp: string): Promise<User> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    this.loginAttempts.assertOpen(user.email, clientIp);
    if (await argon2verify(user.passwordHash ?? DUMMY_PASSWORD_HASH, password)) {
      this.loginAttempts.recordSuccess(user.email, clientIp);
      return user;
    }
    this.loginAttempts.recordFailure(user.email, clientIp);
    throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'The current password is wrong.' });
  }

  private assertMailEnabled(): void {
    if (!this.mail.enabled) throw new ServiceUnavailableException({ code: 'EMAIL_DISABLED', message: 'E-mail is not set up.' });
  }

  private sendVerification(user: Pick<User, 'id' | 'email'>): Promise<void> {
    return this.sendLink('VERIFY_EMAIL', user.id, user.email, (token) => accountEmail('verify', user.email, this.mailConfig.siteUrl, token));
  }

  private sendRestoreLink(kind: 'emailChangeRequested' | 'emailChanged', userId: string, oldEmail: string): Promise<void> {
    return this.sendLink('RESTORE_EMAIL', userId, oldEmail, (token) => accountEmail(kind, oldEmail, this.mailConfig.siteUrl, token));
  }

  private async sendLink(
    purpose: 'VERIFY_EMAIL' | 'RESET_PASSWORD' | 'CHANGE_EMAIL' | 'RESTORE_EMAIL',
    userId: string,
    email: string,
    compose: (token: string) => MailMessage,
  ): Promise<void> {
    const token = await this.tokens.issue(userId, purpose, email);
    try {
      await this.mail.send(compose(token));
    } catch (error) {
      await this.tokens.discard(token);
      throw error;
    }
  }

  private async tellPasswordChanged(email: string): Promise<void> {
    if (!this.mail.enabled) return;
    await this.trySend('passwordChanged', () => this.mail.send(accountEmail('passwordChanged', email, this.mailConfig.siteUrl)));
  }

  /** The log names the message and the failure, never the address or the link. */
  private async trySend(kind: string, send: () => Promise<void>): Promise<boolean> {
    try {
      await send();
      return true;
    } catch (error) {
      this.logger.error(`Account e-mail "${kind}" was not sent: ${error instanceof Error ? error.message : 'unknown error'}`);
      return false;
    }
  }

  private async sendOrFail(kind: string, send: () => Promise<void>): Promise<void> {
    if (await this.trySend(kind, send)) return;
    throw new ServiceUnavailableException({ code: 'EMAIL_NOT_SENT', message: 'The message could not be sent.' });
  }
}

function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

function tooManyMessages(): HttpException {
  return new HttpException({ code: 'RATE_LIMIT_EXCEEDED', message: 'Too many messages; try again later.' }, HttpStatus.TOO_MANY_REQUESTS);
}

function emailTaken(): ConflictException {
  return new ConflictException({ code: 'EMAIL_ALREADY_REGISTERED', message: 'An account with this email already exists.' });
}

/** Two accounts reached for one address at the same moment: the unique index decided. */
function rethrowTaken(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw emailTaken();
  throw error;
}

/** Runs `work`, and answers no sooner than {@link EVEN_ANSWER_MS} after it started, also when it fails. */
async function evenly(work: () => Promise<void>): Promise<void> {
  const floor = new Promise<void>((resolve) => setTimeout(resolve, EVEN_ANSWER_MS));
  try {
    await work();
  } finally {
    await floor;
  }
}
