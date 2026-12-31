import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { AccountToken, AccountTokenPurpose, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** How long each link works. The e-mails and the pages say these numbers. */
export const ACCOUNT_TOKEN_TTL_MS: Record<AccountTokenPurpose, number> = {
  VERIFY_EMAIL: 3 * DAY_MS,
  RESET_PASSWORD: HOUR_MS,
  CHANGE_EMAIL: DAY_MS,
  RESTORE_EMAIL: 7 * DAY_MS,
};

type Db = Prisma.TransactionClient;
type LinkProblem = 'LINK_INVALID' | 'LINK_USED' | 'LINK_EXPIRED' | 'LINK_REPLACED';

export function linkProblem(code: LinkProblem): BadRequestException {
  return new BadRequestException({ code, message: 'This link cannot be used.' });
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** The secret links sent by e-mail (round 10): issue, check, and spend exactly once. */
@Injectable()
export class AccountTokenStore {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * A new link; the raw token is returned once and never stored. The one before it keeps working until this one is on
   * its way ({@link replaceEarlier}).
   */
  issue(userId: string, purpose: AccountTokenPurpose, email: string, now = new Date()): Promise<string> {
    return this.issueIn(this.prisma, userId, purpose, email, now);
  }

  /** {@link issue} inside the transaction that decides the link may exist. */
  async issueIn(tx: Db, userId: string, purpose: AccountTokenPurpose, email: string, now: Date): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now.getTime() + ACCOUNT_TOKEN_TTL_MS[purpose]);
    await tx.accountToken.create({ data: { tokenHash: hashToken(token), userId, purpose, email, expiresAt, createdAt: now } });
    return token;
  }

  /**
   * The link was sent: the unused ones of its purpose before it stop working. Not RESTORE_EMAIL: a thief who changes
   * the address twice must not cancel the owner's link.
   */
  async replaceEarlier(token: string, now = new Date()): Promise<void> {
    const row = await this.prisma.accountToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row || row.purpose === 'RESTORE_EMAIL') return;
    await this.replace(this.prisma, { userId: row.userId, purpose: row.purpose, createdAt: { lt: row.createdAt } }, now);
  }

  /** Forgets a link whose message was not sent. */
  async discard(token: string): Promise<void> {
    await this.prisma.accountToken.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  /** The link's row when it can still be used; otherwise 400 with the reason. Spends nothing. */
  async check(token: string, purposes: AccountTokenPurpose[], now = new Date()): Promise<AccountToken> {
    const row = await this.prisma.accountToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row || !purposes.includes(row.purpose)) throw linkProblem('LINK_INVALID');
    if (row.usedAt) throw linkProblem('LINK_USED');
    if (row.replacedAt) throw linkProblem('LINK_REPLACED');
    if (row.expiresAt <= now) throw linkProblem('LINK_EXPIRED');
    return row;
  }

  /** Spends a checked link inside the transaction that does its work: of two presses at once, one wins. */
  async spend(tx: Db, row: AccountToken, now: Date): Promise<void> {
    const { count } = await tx.accountToken.updateMany({
      where: { tokenHash: row.tokenHash, usedAt: null, replacedAt: null },
      data: { usedAt: now },
    });
    if (count !== 1) throw linkProblem('LINK_USED');
  }

  /** Ends the unused links that match. */
  async replace(tx: Db, where: Prisma.AccountTokenWhereInput, now: Date): Promise<void> {
    await tx.accountToken.updateMany({ where: { AND: [where, { usedAt: null, replacedAt: null }] }, data: { replacedAt: now } });
  }

  /** The new address waiting for its confirmation, if any. */
  async pendingEmail(userId: string, now = new Date()): Promise<string | null> {
    const row = await this.prisma.accountToken.findFirst({
      where: { userId, purpose: 'CHANGE_EMAIL', usedAt: null, replacedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
      select: { email: true },
    });
    return row?.email ?? null;
  }
}
