import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma, RefreshToken } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * A token revoked by its own refresh this recently is still exchanged once more: two tabs, or the page and the API
 * client, refresh with the same cookie at the same moment. Older reuse means the token was copied, unless the answer
 * of that refresh was lost ({@link LOST_ANSWER_WINDOW_MS}).
 */
export const ROTATION_GRACE_MS = 30_000;

/**
 * A token used again this long after its rotation, while the token that replaced it was never used, is taken as a lost
 * answer (a dropped mobile network, a tab closed mid-refresh): it is exchanged once more, once per family. Kept short,
 * because a longer window would let a copied token be spent as long as the member had not refreshed again.
 */
export const LOST_ANSWER_WINDOW_MS = 2 * 60_000;

/**
 * `replacedAt` of a successor retired by a lost answer: it never had a grace of its own, and a family holding one has
 * spent its one recovery.
 */
const RETIRED_AT = new Date(0);

/** The life of a token signed before this table when its `exp` is missing (the refresh TTL's default). */
const LEGACY_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface RefreshClaims {
  sub: string;
  jti?: string;
  fam?: string;
  /** Seconds since the epoch (the JWT `exp`). */
  exp?: number;
  /** Seconds since the epoch (the JWT `iat`). */
  iat?: number;
}

/** A signed-in device as far as we know it: no name or address is stored, only when it last refreshed its session. */
export interface ActiveSession {
  familyId: string;
  lastUsedAt: Date;
}

/** Refresh-token rows (round 9, W1-4): rotation, reuse detection and logout. */
@Injectable()
export class RefreshTokenStore {
  constructor(private readonly prisma: PrismaService) {}

  /** Records a new token of `familyId` (a new family when null) and drops the user's expired rows. */
  async issue(userId: string, familyId: string | null, expiresAt: Date, now = new Date()): Promise<{ jti: string; familyId: string }> {
    const jti = randomUUID();
    const family = familyId ?? randomUUID();
    await this.prisma.$transaction([
      this.prisma.refreshToken.deleteMany({ where: { userId, expiresAt: { lt: now } } }),
      this.prisma.refreshToken.create({ data: { jti, familyId: family, userId, expiresAt } }),
    ]);
    return { jti, familyId: family };
  }

  /**
   * Spends a refresh token; returns the family the next token joins, or null when it must be refused.
   *
   * - A token signed before this table (no `fam` claim) is accepted until it expires, so nobody is signed out by the
   *   deploy. One with a `jti` (every token since 8a9e6cf5, so all of production) is recorded as spent in a new family
   *   on its first use, and from then on is a rotated token like any other. One without a `jti` cannot be tracked.
   * - A token used again after its rotation is still exchanged within {@link ROTATION_GRACE_MS}, or within
   *   {@link LOST_ANSWER_WINDOW_MS} when the token that replaced it was never used: the answer of that refresh was lost,
   *   so its holder never had the new token. That unused successor is retired, so if the other party holds it after
   *   all, its next use is caught as reuse. Once per family.
   * - Any other reuse revokes the family and raises the user's tokenVersion, so the access tokens of the copy stop at
   *   once; every other device gets 401 once and refreshes. A family that is already dead (caught before, or signed
   *   out) is only refused: an old copied token must not sign the member's devices out again and again.
   */
  async consume(claims: RefreshClaims, now = new Date()): Promise<string | null> {
    if (!claims.jti) return claims.fam ? null : randomUUID();
    if (!claims.fam) return this.consumeLegacy(claims as RefreshClaims & { jti: string }, now);
    const row = await this.prisma.refreshToken.findUnique({ where: { jti: claims.jti } });
    if (!row || row.userId !== claims.sub || row.familyId !== claims.fam || row.expiresAt <= now) return null;
    return this.spend(row, now);
  }

  /** Logout: every token of the family stops working. Answers how many still worked. */
  async revokeFamily(familyId: string, now = new Date()): Promise<number> {
    const { count } = await this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: now } });
    return count;
  }

  /** Every session of the user stops working, except `keepFamilyId` when given. */
  async revokeAll(
    userId: string,
    keepFamilyId: string | undefined,
    now = new Date(),
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    await db.refreshToken.updateMany({
      where: { userId, revokedAt: null, ...(keepFamilyId ? { familyId: { not: keepFamilyId } } : {}) },
      data: { revokedAt: now },
    });
  }

  /** The families that can still refresh, the most recently used first. */
  async activeSessions(userId: string, now = new Date()): Promise<ActiveSession[]> {
    const rows = await this.prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
      select: { familyId: true, createdAt: true },
    });
    const sessions = new Map<string, ActiveSession>();
    for (const row of rows) {
      if (!sessions.has(row.familyId)) sessions.set(row.familyId, { familyId: row.familyId, lastUsedAt: row.createdAt });
    }
    return [...sessions.values()];
  }

  /**
   * Logout with a token from before this table (a `jti`, no `fam`): it is written as a revoked token of a dead family,
   * so {@link consume} refuses it from now on; when it was already spent, the family it opened is revoked.
   */
  async revokeLegacy(claims: RefreshClaims & { jti: string }, now = new Date()): Promise<void> {
    const { count } = await this.prisma.refreshToken.createMany({
      data: [{ jti: claims.jti, familyId: randomUUID(), userId: claims.sub, expiresAt: this.legacyExpiry(claims, now), revokedAt: now }],
      skipDuplicates: true,
    });
    if (count === 1) return;
    const row = await this.prisma.refreshToken.findUnique({ where: { jti: claims.jti } });
    if (row && row.userId === claims.sub) await this.revokeFamily(row.familyId, now);
  }

  /** The first use of a token from before this table opens a family with the token already spent in it. */
  private async consumeLegacy(claims: RefreshClaims & { jti: string }, now: Date): Promise<string | null> {
    const familyId = randomUUID();
    const { count } = await this.prisma.refreshToken.createMany({
      data: [{ jti: claims.jti, familyId, userId: claims.sub, expiresAt: this.legacyExpiry(claims, now), revokedAt: now, replacedAt: now }],
      skipDuplicates: true,
    });
    if (count === 1) return familyId;
    const row = await this.prisma.refreshToken.findUnique({ where: { jti: claims.jti } });
    if (!row || row.userId !== claims.sub || row.expiresAt <= now) return null;
    return this.spend(row, now);
  }

  private legacyExpiry(claims: RefreshClaims, now: Date): Date {
    return claims.exp !== undefined ? new Date(claims.exp * 1000) : new Date(now.getTime() + LEGACY_TTL_MS);
  }

  private async spend(row: RefreshToken, now: Date): Promise<string | null> {
    if (!row.revokedAt) {
      const spent = await this.prisma.refreshToken.updateMany({
        where: { jti: row.jti, revokedAt: null },
        data: { revokedAt: now, replacedAt: now },
      });
      if (spent.count === 1) return row.familyId;
      return (await this.withinGrace(row.familyId, now, now)) ? row.familyId : null;
    }
    if (row.replacedAt && (await this.withinGrace(row.familyId, row.replacedAt, now))) return row.familyId;
    if (await this.retireUnusedSuccessor(row, now)) return row.familyId;
    if ((await this.revokeFamily(row.familyId, now)) > 0) {
      await this.prisma.user.update({ where: { id: row.userId }, data: { tokenVersion: { increment: 1 } } });
    }
    return null;
  }

  /** Within the grace of a rotation, and the family was not revoked as a whole (logout or reuse). */
  private async withinGrace(familyId: string, replacedAt: Date, now: Date): Promise<boolean> {
    if (now.getTime() - replacedAt.getTime() > ROTATION_GRACE_MS) return false;
    return !(await this.familyKilled(familyId));
  }

  /**
   * A lost answer ({@link LOST_ANSWER_WINDOW_MS}): `row` was rotated within the window, the token issued right after it
   * (the next one created in its family) was never used, and the family has not used its one recovery. That successor
   * is retired and true is returned. False otherwise, also when no successor exists.
   */
  private async retireUnusedSuccessor(row: RefreshToken, now: Date): Promise<boolean> {
    if (!row.replacedAt || row.replacedAt.getTime() === RETIRED_AT.getTime()) return false;
    if (now.getTime() - row.replacedAt.getTime() > LOST_ANSWER_WINDOW_MS) return false;
    if (await this.familyKilled(row.familyId)) return false;
    if ((await this.prisma.refreshToken.count({ where: { familyId: row.familyId, replacedAt: RETIRED_AT } })) > 0) return false;
    const next = await this.prisma.refreshToken.findFirst({
      where: { familyId: row.familyId, jti: { not: row.jti }, createdAt: { gte: row.createdAt } },
      orderBy: { createdAt: 'asc' },
    });
    if (!next || next.revokedAt) return false;
    const retired = await this.prisma.refreshToken.updateMany({
      where: { jti: next.jti, revokedAt: null },
      data: { revokedAt: now, replacedAt: RETIRED_AT },
    });
    return retired.count === 1;
  }

  private async familyKilled(familyId: string): Promise<boolean> {
    return (await this.prisma.refreshToken.count({ where: { familyId, revokedAt: { not: null }, replacedAt: null } })) > 0;
  }
}
