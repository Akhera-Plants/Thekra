import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MAIL_CONFIG } from '../mail/mail.constants.js';
import type { MailConfig } from '../mail/mail-config.js';
import { MailRefusedError, MailTransport } from '../mail/mail-transport.js';
import { accountEmail, type AccountEmailKind } from './account-emails.js';

const MINUTE_MS = 60_000;
/**
 * No longer than a reset link works: whoever asks for someone's resets until they are held back has left a link in the
 * owner's inbox that works until the next one can be sent.
 */
export const HOUR_LIMIT_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * 60 * MINUTE_MS;

interface MailShare {
  /** Messages in 24 hours to everyone together. */
  total: number;
  /** Messages in 24 hours to one account. */
  perAccount?: number;
  /** Messages in an hour to one account, and then not two in the same minute. */
  perHour?: number;
}

/**
 * The provider's free plan sends 300 messages a day to everyone together, and anyone can start a sign-up with any
 * address. So each share is counted from its own messages, none can use up another's, and together they stay under 300.
 * - A reset link has two: accounts with a confirmed address keep theirs whatever is done with new, unconfirmed ones.
 *   Neither has a daily limit per account: a stranger can ask for anyone's, and would leave the owner without recovery
 *   for the rest of the day. The hourly one is enough.
 * - The warnings (a changed password, a change of address asked for, and made) are limited per account, so a stranger
 *   working on their own account does not silence the warnings of others.
 */
export const DAILY_SHARES = {
  verify: { total: 60, perAccount: 10, perHour: 3 },
  confirmNewEmail: { total: 30, perAccount: 5 },
  resetConfirmed: { total: 65, perHour: 2 },
  resetUnconfirmed: { total: 35, perHour: 2 },
  passwordChanged: { total: 40, perAccount: 3 },
  emailChangeRequested: { total: 30, perAccount: 5, perHour: 3 },
  emailChanged: { total: 30, perAccount: 5 },
} satisfies Record<string, MailShare>;

export type MailShareName = keyof typeof DAILY_SHARES;

/** A place for one message, or why there is none: this account asked too often, or the day's messages are used up. */
export type MailPlace = { id: string } | { id: null; refusedBy: 'hour' | 'day' };

/** The log warns once a share has this part of it used. */
const NEARLY_USED = 0.8;

/** Sends the account's messages, each within its share of the day. */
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

  /**
   * Takes a place for one message before the message exists. Every limit is counted here, one request at a time, so
   * requests at the same moment cannot pass them. Give the place back with {@link leavePlace} when nothing is sent.
   */
  takePlace(name: MailShareName, userId: string, now = new Date()): Promise<MailPlace> {
    const { total, perAccount = Infinity, perHour }: MailShare = DAILY_SHARES[name];
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('sent-mail', 0))`;
      await tx.sentMail.deleteMany({ where: { sentAt: { lte: new Date(now.getTime() - DAY_MS) } } });
      const own = await tx.sentMail.findMany({ where: { share: name, userId }, select: { sentAt: true } });
      const sentWithin = (ms: number) => own.filter(({ sentAt }) => sentAt.getTime() > now.getTime() - ms).length;
      if (perHour !== undefined && (sentWithin(MINUTE_MS) > 0 || sentWithin(HOUR_LIMIT_MS) >= perHour)) return { id: null, refusedBy: 'hour' };
      const used = await tx.sentMail.count({ where: { share: name } });
      if (used >= total || own.length >= perAccount) {
        this.logger.warn(`No place for an account e-mail: "${name}" has ${used} of ${total} today`);
        return { id: null, refusedBy: 'day' };
      }
      if (used + 1 === Math.ceil(total * NEARLY_USED)) this.logger.warn(`Account e-mail "${name}" is near its limit: ${used + 1} of ${total} today`);
      return tx.sentMail.create({ data: { share: name, userId, sentAt: now }, select: { id: true } });
    });
  }

  async leavePlace(place: string): Promise<void> {
    await this.prisma.sentMail.deleteMany({ where: { id: place } });
  }

  /** False when it was not sent. The log names the message and the failure, never the address or the link. */
  async send(place: string, kind: AccountEmailKind, to: string, token?: string): Promise<boolean> {
    try {
      await this.mail.send(accountEmail(kind, to, this.config.siteUrl, token));
      return true;
    } catch (error) {
      this.logger.error(`Account e-mail "${kind}" was not sent: ${error instanceof Error ? error.message : 'unknown error'}`);
      if (error instanceof MailRefusedError) await this.leavePlace(place);
      return false;
    }
  }
}

export function mailNotSent(): ServiceUnavailableException {
  return new ServiceUnavailableException({ code: 'EMAIL_NOT_SENT', message: 'The message could not be sent.' });
}
