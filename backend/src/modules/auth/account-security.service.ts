import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, type AccountToken, type User } from '@prisma/client';
import { verify as argon2verify } from 'argon2';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PushService } from '../push/push.service.js';
import { UsersService } from '../users/users.service.js';
import type { AccountEmailKind } from './account-emails.js';
import { AccountMailer, mailNotSent, type MailShareName } from './account-mailer.js';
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly auth: AuthService,
    private readonly tokens: AccountTokenStore,
    private readonly refreshTokens: RefreshTokenStore,
    private readonly loginAttempts: LoginAttempts,
    private readonly push: PushService,
    private readonly mail: AccountMailer,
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
    if (this.mail.enabled) await this.sendVerification(user, (await this.mail.takePlace('verify', user.id)).id);
  }

  async resendVerification(userId: string): Promise<void> {
    this.assertMailEnabled();
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.emailVerifiedAt) return;
    if (!(await this.sendVerification(user, await this.requirePlace('verify', userId)))) throw mailNotSent();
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
    await evenly(async () => {
      const confirmPlace = await this.requirePlace('confirmNewEmail', userId);
      try {
        const isTold = await this.sendLink('emailChangeRequested', await this.requirePlace('emailChangeRequested', userId), user.email, () =>
          this.issueWhileVerified(user, 'RESTORE_EMAIL', user.email),
        );
        if (!isTold) throw mailNotSent();
        if (await this.users.isEmailHeld(newEmail, userId)) return await this.mail.leavePlace(confirmPlace);
      } catch (error) {
        await this.mail.leavePlace(confirmPlace);
        throw error;
      }
      const isSent = await this.sendLink('confirmNewEmail', confirmPlace, newEmail, () => this.issueWhileVerified(user, 'CHANGE_EMAIL', newEmail));
      if (!isSent) throw mailNotSent();
    });
  }

  /** A press on «أكّد بريدي»: proves the current address, or moves the account to the new one. */
  async confirmEmail(token: string, now = new Date()): Promise<{ email: string; changed: boolean }> {
    const link = await this.tokens.check(token, ['VERIFY_EMAIL', 'CHANGE_EMAIL'], now);
    if (link.purpose === 'CHANGE_EMAIL') return this.moveToNewEmail(link, now);
    await this.prisma.$transaction(async (tx) => {
      await this.tokens.spend(tx, link, now);
      const { count } = await tx.user.updateMany({ where: { id: link.userId, email: link.email }, data: { emailVerifiedAt: now } });
      if (count !== 1) throw linkProblem('LINK_REPLACED');
    });
    return { email: link.email, changed: false };
  }

  /** The old address is always told, with «لم أكن أنا»: when today has no place for that message, nothing changes yet. */
  private async moveToNewEmail(link: AccountToken, now: Date): Promise<{ email: string; changed: boolean }> {
    if (await this.users.isEmailHeld(link.email, link.userId, now)) throw emailTaken();
    const place = await this.requirePlace('emailChanged', link.userId);
    try {
      const old = await this.prisma.$transaction(async (tx) => {
        await this.tokens.spend(tx, link, now);
        const user = await tx.user.findUniqueOrThrow({ where: { id: link.userId } });
        await tx.user.update({ where: { id: user.id }, data: { email: link.email, emailVerifiedAt: now } });
        // Links to the old address must not act on the account any more.
        await this.tokens.replace(tx, { userId: user.id, purpose: { not: 'RESTORE_EMAIL' } }, now);
        // Issued here, so «لم أكن أنا» from an earlier address, pressed right after, ends this one with the rest.
        return { email: user.email, restoreToken: await this.tokens.issueIn(tx, user.id, 'RESTORE_EMAIL', user.email, now) };
      });
      await this.sendLink('emailChanged', place, old.email, () => Promise.resolve(old.restoreToken));
    } catch (error) {
      await this.mail.leavePlace(place);
      rethrowTaken(error);
    }
    return { email: link.email, changed: true };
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
      if (!user) return;
      const { id: place } = await this.mail.takePlace(user.emailVerifiedAt ? 'resetConfirmed' : 'resetUnconfirmed', user.id);
      await this.sendLink('reset', place, user.email, () => this.tokens.issue(user.id, 'RESET_PASSWORD', user.email));
    });
  }

  /** Spends a reset link: the new password, every session ended, and the address proved (the link arrived there). */
  async resetPassword(token: string, newPassword: string, clientIp: string, now = new Date()): Promise<void> {
    const link = await this.tokens.check(token, ['RESET_PASSWORD'], now);
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.$transaction(async (tx) => {
      await this.tokens.spend(tx, link, now);
      // The account may have moved to another address since the link was sent.
      const { count } = await tx.user.updateMany({ where: { id: link.userId, email: link.email }, data: { passwordHash, emailVerifiedAt: now } });
      if (count !== 1) throw linkProblem('LINK_REPLACED');
      await this.tokens.replace(tx, { userId: link.userId, purpose: { not: 'RESTORE_EMAIL' } }, now);
      await this.endSessions(tx, link.userId, undefined, now);
    });
    await this.afterSessionsEnded(link.userId, undefined);
    // The owner proved the address, so earlier wrong guesses no longer hold their sign-in back.
    this.loginAttempts.recordSuccess(link.email, clientIp);
    await this.tellPasswordChanged(link.userId, link.email);
  }

  /** Ends every session and starts a new one for the device that changed the password. */
  async changePassword(userId: string, currentPassword: string, newPassword: string, clientIp: string, now = new Date()): Promise<TokenPair> {
    const verified = await this.verifiedByPassword(userId, currentPassword, clientIp);
    const passwordHash = await hashPassword(newPassword);
    const user = await this.prisma.$transaction(async (tx) => {
      await this.updateWhileVerified(tx, verified, { passwordHash });
      await this.tokens.replace(tx, { userId, purpose: { in: ['RESET_PASSWORD', 'CHANGE_EMAIL'] } }, now);
      await this.endSessions(tx, userId, undefined, now);
      return tx.user.findUniqueOrThrow({ where: { id: userId } });
    });
    await this.afterSessionsEnded(userId, undefined);
    const session = await this.auth.startSession(user);
    if (verified.emailVerifiedAt) await this.tellPasswordChanged(userId, verified.email);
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
    throw wrongPassword();
  }

  /**
   * Writes to the account only while the password checked for `user` is still its password and its sessions were not
   * ended since: a reset or «لم أكن أنا» that finished meanwhile wins. The write locks the row, so one that starts now
   * comes after this transaction and undoes it.
   */
  private async updateWhileVerified(tx: Prisma.TransactionClient, user: User, data: Prisma.UserUpdateManyMutationInput): Promise<void> {
    const { count } = await tx.user.updateMany({
      where: { id: user.id, passwordHash: user.passwordHash, sessionsEndedAt: user.sessionsEndedAt },
      data,
    });
    if (count !== 1) throw wrongPassword();
  }

  private issueWhileVerified(user: User, purpose: 'CHANGE_EMAIL' | 'RESTORE_EMAIL', email: string, now = new Date()): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      await this.updateWhileVerified(tx, user, { updatedAt: now });
      return this.tokens.issueIn(tx, user.id, purpose, email, now);
    });
  }

  private assertMailEnabled(): void {
    if (!this.mail.enabled) throw new ServiceUnavailableException({ code: 'EMAIL_DISABLED', message: 'E-mail is not set up.' });
  }

  /** A place in the day's messages, or the reason as an error: 429 when this account asked too often, else 503. */
  private async requirePlace(name: MailShareName, userId: string): Promise<string> {
    const place = await this.mail.takePlace(name, userId);
    if (place.id === null) throw place.refusedBy === 'hour' ? tooManyMessages() : mailNotSent();
    return place.id;
  }

  private sendVerification(user: Pick<User, 'id' | 'email'>, place: string | null): Promise<boolean> {
    return this.sendLink('verify', place, user.email, () => this.tokens.issue(user.id, 'VERIFY_EMAIL', user.email));
  }

  /**
   * Sends a link that has a place in the day. It is issued only then, and ends the one before it only once it is on its
   * way: a member never loses a working link to one that did not arrive. False when it was not sent; it is then
   * forgotten.
   */
  private async sendLink(kind: AccountEmailKind, place: string | null, to: string, issue: () => Promise<string>): Promise<boolean> {
    if (!place) return false;
    let token: string;
    try {
      token = await issue();
    } catch (error) {
      await this.mail.leavePlace(place);
      throw error;
    }
    if (await this.mail.send(place, kind, to, token)) {
      await this.tokens.replaceEarlier(token);
      return true;
    }
    await this.tokens.discard(token);
    return false;
  }

  /** Only to an address its owner confirmed: an unconfirmed one may be a stranger's, typed by mistake. */
  private async tellPasswordChanged(userId: string, email: string): Promise<void> {
    if (!this.mail.enabled) return;
    const { id: place } = await this.mail.takePlace('passwordChanged', userId);
    if (place) await this.mail.send(place, 'passwordChanged', email);
  }
}

function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

function wrongPassword(): UnauthorizedException {
  return new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'The current password is wrong.' });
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
