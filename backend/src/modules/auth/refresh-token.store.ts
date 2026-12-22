import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * A token revoked by its own refresh this recently is still exchanged once more: two tabs, or the page and the API
 * client, refresh with the same cookie at the same moment. Older reuse means the token was copied.
 */
export const ROTATION_GRACE_MS = 30_000;

export interface RefreshClaims {
  sub: string;
  jti?: string;
  fam?: string;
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
   * Spends a refresh token; returns the family the next token joins, or null when it must be refused. A token issued
   * before this table existed (no `fam` claim) cannot be tracked: it is still accepted until it expires and starts a
   * new family, so members stay signed in across the deploy and move to tracked tokens on their next refresh. Reuse
   * of a revoked token revokes its family and raises the user's tokenVersion.
   */
  async consume(claims: RefreshClaims, now = new Date()): Promise<string | null> {
    if (!claims.fam) return claims.jti ? null : randomUUID();
    if (!claims.jti) return null;
    const row = await this.prisma.refreshToken.findUnique({ where: { jti: claims.jti } });
    if (!row || row.userId !== claims.sub || row.familyId !== claims.fam || row.expiresAt <= now) return null;
    if (!row.revokedAt) {
      const spent = await this.prisma.refreshToken.updateMany({
        where: { jti: row.jti, revokedAt: null },
        data: { revokedAt: now, replacedAt: now },
      });
      if (spent.count === 1) return row.familyId;
      return (await this.withinGrace(row.familyId, now, now)) ? row.familyId : null;
    }
    if (row.replacedAt && (await this.withinGrace(row.familyId, row.replacedAt, now))) return row.familyId;
    await this.revokeFamily(row.familyId, now);
    await this.prisma.user.update({ where: { id: row.userId }, data: { tokenVersion: { increment: 1 } } });
    return null;
  }

  /** Logout: every token of the family stops working. */
  async revokeFamily(familyId: string, now = new Date()): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: now } });
  }

  /** Within the grace of a rotation, and the family was not revoked as a whole (logout or reuse). */
  private async withinGrace(familyId: string, replacedAt: Date, now: Date): Promise<boolean> {
    if (now.getTime() - replacedAt.getTime() > ROTATION_GRACE_MS) return false;
    const killed = await this.prisma.refreshToken.count({ where: { familyId, revokedAt: { not: null }, replacedAt: null } });
    return killed === 0;
  }
}
