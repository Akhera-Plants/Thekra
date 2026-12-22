import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { RefreshToken } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * A token revoked by its own refresh this recently is still exchanged once more: two tabs, or the page and the API
 * client, refresh with the same cookie at the same moment. Older reuse means the token was copied, unless the token
 * that replaced it was never used (the answer of that refresh was lost; see {@link RefreshTokenStore.consume}).
 */
export const ROTATION_GRACE_MS = 30_000;

/** The life of a token signed before this table when its `exp` is missing (the refresh TTL's default). */
const LEGACY_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface RefreshClaims {
  sub: string;
  jti?: string;
  fam?: string;
  /** Seconds since the epoch (the JWT `exp`). */
  exp?: number;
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
   * - A token used again after its rotation is still exchanged within {@link ROTATION_GRACE_MS}, or when the token that
   *   replaced it was never used: the answer of that refresh was lost (a dropped mobile network, a closed tab), so its
   *   holder never had the new token. That unused successor is retired, so if the other party holds it after all, its
   *   next use is caught as reuse.
   * - Any other reuse revokes the family and raises the user's tokenVersion.
   */
  async consume(claims: RefreshClaims, now = new Date()): Promise<string | null> {
    if (!claims.jti) return claims.fam ? null : randomUUID();
    if (!claims.fam) return this.consumeLegacy(claims as RefreshClaims & { jti: string }, now);
    const row = await this.prisma.refreshToken.findUnique({ where: { jti: claims.jti } });
    if (!row || row.userId !== claims.sub || row.familyId !== claims.fam || row.expiresAt <= now) return null;
    return this.spend(row, now);
  }

  /** Logout: every token of the family stops working. */
  async revokeFamily(familyId: string, now = new Date()): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: now } });
  }

  /** The first use of a token from before this table opens a family with the token already spent in it. */
  private async consumeLegacy(claims: RefreshClaims & { jti: string }, now: Date): Promise<string | null> {
    const familyId = randomUUID();
    const expiresAt = claims.exp !== undefined ? new Date(claims.exp * 1000) : new Date(now.getTime() + LEGACY_TTL_MS);
    const { count } = await this.prisma.refreshToken.createMany({
      data: [{ jti: claims.jti, familyId, userId: claims.sub, expiresAt, revokedAt: now, replacedAt: now }],
      skipDuplicates: true,
    });
    if (count === 1) return familyId;
    const row = await this.prisma.refreshToken.findUnique({ where: { jti: claims.jti } });
    if (!row || row.userId !== claims.sub || row.expiresAt <= now) return null;
    return this.spend(row, now);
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
    if (row.replacedAt && (await this.retireUnusedSuccessor(row, now))) return row.familyId;
    await this.revokeFamily(row.familyId, now);
    await this.prisma.user.update({ where: { id: row.userId }, data: { tokenVersion: { increment: 1 } } });
    return null;
  }

  /** Within the grace of a rotation, and the family was not revoked as a whole (logout or reuse). */
  private async withinGrace(familyId: string, replacedAt: Date, now: Date): Promise<boolean> {
    if (now.getTime() - replacedAt.getTime() > ROTATION_GRACE_MS) return false;
    return !(await this.familyKilled(familyId));
  }

  /**
   * The token issued right after `row` (the next one created in its family) was never used: it is retired as replaced
   * and true is returned. True too when none was issued (the refresh failed after spending `row`). False when it was
   * used or the family was revoked as a whole.
   */
  private async retireUnusedSuccessor(row: RefreshToken, now: Date): Promise<boolean> {
    if (await this.familyKilled(row.familyId)) return false;
    const next = await this.prisma.refreshToken.findFirst({
      where: { familyId: row.familyId, jti: { not: row.jti }, createdAt: { gte: row.createdAt } },
      orderBy: { createdAt: 'asc' },
    });
    if (!next) return true;
    if (next.revokedAt) return false;
    const retired = await this.prisma.refreshToken.updateMany({
      where: { jti: next.jti, revokedAt: null },
      data: { revokedAt: now, replacedAt: now },
    });
    return retired.count === 1;
  }

  private async familyKilled(familyId: string): Promise<boolean> {
    return (await this.prisma.refreshToken.count({ where: { familyId, revokedAt: { not: null }, replacedAt: null } })) > 0;
  }
}
