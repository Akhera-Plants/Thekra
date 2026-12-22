import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MAIL_CONFIG } from '../mail/mail.constants.js';
import type { MailConfig } from '../mail/mail-config.js';
import { MailRefusedError, MailTransport } from '../mail/mail-transport.js';
import { accountEmail, type AccountEmailKind } from './account-emails.js';

const DAY_MS = 24 * 60 * 60_000;

interface MailShare {
  /** Messages in 24 hours to everyone together. */
  total: number;
  /** Messages in 24 hours to one account. */
  perAccount?: number;
}

/**
 * The provider's free plan sends 300 messages a day to everyone together, and anyone can start a sign-up with any
 * address. So each share is counted from its own messages, none can use up another's, and together they stay under 300.
 * - A reset link has two: accounts with a confirmed address keep theirs whatever is done with new, unconfirmed ones.
 *   Neither has a limit per account: a stranger can ask for anyone's, and would leave the owner without recovery for the
 *   rest of the day. The hourly limit of AccountTokenStore is enough.
 * - The warnings (a changed password, a change of address asked for, and made) are limited per account, so a stranger
 *   working on their own account does not silence the warnings of others.
 */
export const DAILY_SHARES = {
  confirmation: { total: 90, perAccount: 10 },
  resetConfirmed: { total: 65 },
  resetUnconfirmed: { total: 35 },
  passwordChanged: { total: 40, perAccount: 3 },
  emailChangeRequested: { total: 30, perAccount: 5 },
  emailChanged: { total: 30, perAccount: 5 },
} satisfies Record<string, MailShare>;

export type MailShareName = keyof typeof DAILY_SHARES;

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
   * A place for one message, or null when today's share (or this account's part of it) is used up. Taken before the
   * message exists, one at a time, so requests at the same moment cannot pass the share. Give it back with
   * {@link leavePlace} when nothing is sent after all.
   */
  takePlace(name: MailShareName, userId: string, now = new Date()): Promise<string | null> {
    const { total, perAccount = Infinity }: MailShare = DAILY_SHARES[name];
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('sent-mail', 0))`;
      await tx.sentMail.deleteMany({ where: { sentAt: { lte: new Date(now.getTime() - DAY_MS) } } });
      const used = await tx.sentMail.count({ where: { share: name } });
      if (used >= total || (await tx.sentMail.count({ where: { share: name, userId } })) >= perAccount) {
        this.logger.warn(`No place for an account e-mail: "${name}" has ${used} of ${total} today`);
        return null;
      }
      if (used + 1 === Math.ceil(total * NEARLY_USED)) this.logger.warn(`Account e-mail "${name}" is near its limit: ${used + 1} of ${total} today`);
      return (await tx.sentMail.create({ data: { share: name, userId, sentAt: now } })).id;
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
