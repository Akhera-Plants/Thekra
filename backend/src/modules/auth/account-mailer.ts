import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MAIL_CONFIG } from '../mail/mail.constants.js';
import type { MailConfig } from '../mail/mail-config.js';
import { MailRefusedError, MailTransport } from '../mail/mail-transport.js';
import { accountEmail, type AccountEmailKind } from './account-emails.js';

const DAY_MS = 24 * 60 * 60_000;

interface MailShare {
  kinds: AccountEmailKind[];
  /** Messages in 24 hours to everyone together. */
  total: number;
  /** Messages in 24 hours to one account. */
  perAccount?: number;
}

/**
 * The provider's free plan sends 300 messages a day to everyone together, and anyone can start a sign-up with any
 * address. So each group has its own share, counted from its own messages, and no group can use up another's; together
 * they stay under 300. An account gets three notices of a changed password a day: its owner is warned by the first, and
 * a stranger changing their own password again and again does not silence the notices of others.
 */
export const DAILY_SHARES: MailShare[] = [
  { kinds: ['verify', 'confirmNewEmail'], total: 100 },
  { kinds: ['reset'], total: 90 },
  { kinds: ['passwordChanged'], total: 50, perAccount: 3 },
  { kinds: ['emailChangeRequested', 'emailChanged'], total: 50 },
];

/** Sends the account's messages, each group within its share of the day. */
@Injectable()
export class AccountMailer {
  private readonly logger = new Logger(AccountMailer.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailTransport,
    @Inject(MAIL_CONFIG) private readonly config: MailConfig,
  ) {}

  get enabled(): boolean {
    return this.mail.enabled;
  }

  /** Whether today's share of this kind has room for one more message to this account. */
  async hasShare(kind: AccountEmailKind, userId: string, now = new Date(), db: Prisma.TransactionClient = this.prisma): Promise<boolean> {
    const { kinds, total, perAccount } = DAILY_SHARES.find((share) => share.kinds.includes(kind))!;
    const where = { kind: { in: kinds }, sentAt: { gt: new Date(now.getTime() - DAY_MS) } };
    if ((await db.sentMail.count({ where })) >= total) return false;
    return perAccount === undefined || (await db.sentMail.count({ where: { ...where, userId } })) < perAccount;
  }

  /** False when it was not sent. The log names the message and the failure, never the address or the link. */
  async trySend(kind: AccountEmailKind, userId: string, to: string, token?: string): Promise<boolean> {
    const placeId = await this.takePlace(kind, userId);
    if (!placeId) {
      this.logger.warn(`Account e-mail "${kind}" was not sent: today's share of messages is used up`);
      return false;
    }
    try {
      await this.mail.send(accountEmail(kind, to, this.config.siteUrl, token));
      return true;
    } catch (error) {
      this.logger.error(`Account e-mail "${kind}" was not sent: ${error instanceof Error ? error.message : 'unknown error'}`);
      if (error instanceof MailRefusedError) await this.prisma.sentMail.deleteMany({ where: { id: placeId } });
      return false;
    }
  }

  /** Counts the message before it is sent, one at a time, so requests at the same moment cannot pass the share. */
  private takePlace(kind: AccountEmailKind, userId: string, now = new Date()): Promise<string | null> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('sent-mail', 0))`;
      if (!(await this.hasShare(kind, userId, now, tx))) return null;
      await tx.sentMail.deleteMany({ where: { sentAt: { lt: new Date(now.getTime() - DAY_MS) } } });
      return (await tx.sentMail.create({ data: { kind, userId, sentAt: now } })).id;
    });
  }
}

export function mailNotSent(): ServiceUnavailableException {
  return new ServiceUnavailableException({ code: 'EMAIL_NOT_SENT', message: 'The message could not be sent.' });
}
