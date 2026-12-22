import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MAIL_CONFIG } from '../mail/mail.constants.js';
import type { MailConfig } from '../mail/mail-config.js';
import { MailTransport } from '../mail/mail-transport.js';
import { accountEmail, type AccountEmailKind } from './account-emails.js';

const DAY_MS = 24 * 60 * 60_000;

/**
 * The provider's free plan sends 300 messages a day to everyone together, and anyone can start a sign-up with any
 * address. A kind listed here stops once this many messages of all kinds went out in 24 hours, so what is left of the
 * day stays for the kinds that are not listed: a reset link and «لم أكن أنا», without which an account cannot be saved.
 * The notice of a changed password stops later than the ordinary ones: it is a warning too, but a member can cause it
 * at will.
 */
const DAILY_SHARE: Partial<Record<AccountEmailKind, number>> = {
  verify: 150,
  confirmNewEmail: 150,
  passwordChanged: 200,
};

/** Sends the account's messages, and keeps the day's share for recovery. */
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

  /** Whether today's share of this kind has room. */
  async hasShare(kind: AccountEmailKind, now = new Date()): Promise<boolean> {
    const share = DAILY_SHARE[kind];
    if (share === undefined) return true;
    return (await this.prisma.sentMail.count({ where: { sentAt: { gt: new Date(now.getTime() - DAY_MS) } } })) < share;
  }

  /** False when it was not sent. The log names the message and the failure, never the address or the link. */
  async trySend(kind: AccountEmailKind, to: string, token?: string): Promise<boolean> {
    if (!(await this.hasShare(kind))) {
      this.logger.warn(`Account e-mail "${kind}" was not sent: today's share of messages is used up`);
      return false;
    }
    try {
      await this.mail.send(accountEmail(kind, to, this.config.siteUrl, token));
    } catch (error) {
      this.logger.error(`Account e-mail "${kind}" was not sent: ${error instanceof Error ? error.message : 'unknown error'}`);
      return false;
    }
    await this.record(kind);
    return true;
  }

  /** Only the kind and the time are kept, for as long as they count. */
  private async record(kind: AccountEmailKind, now = new Date()): Promise<void> {
    await this.prisma.sentMail.create({ data: { kind, sentAt: now } });
    await this.prisma.sentMail.deleteMany({ where: { sentAt: { lt: new Date(now.getTime() - DAY_MS) } } });
  }
}

export function mailNotSent(): ServiceUnavailableException {
  return new ServiceUnavailableException({ code: 'EMAIL_NOT_SENT', message: 'The message could not be sent.' });
}
