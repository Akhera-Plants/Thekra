import { Injectable, Logger } from '@nestjs/common';
import type { User } from '@prisma/client';
import { paginated, type PaginatedResult } from '../../common/dto/paginated-result.js';
import type { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface CreateUserDto {
  email: string;
  passwordHash: string;
  displayName?: string;
}

/** What the desk's «المستخدمون» shows of an account; never the password hash. */
const ADMIN_USER_FIELDS = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  createdAt: true,
  lastLoginAt: true,
} as const;

export type AdminUserRow = Pick<User, keyof typeof ADMIN_USER_FIELDS>;

/**
 * Thin service that owns User persistence.
 * Used by AuthService, and read-only by the desk's «المستخدمون» (UsersAdminController).
 */
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /**
   * Whether an address is an account's, or still promised to one: for as long as the old owner of an address can put it
   * back with «لم أكن أنا» (AccountToken RESTORE_EMAIL), nobody else may take it, or a thief could block the recovery.
   */
  async isEmailHeld(email: string, exceptUserId?: string, now = new Date()): Promise<boolean> {
    const except = exceptUserId ? { not: exceptUserId } : undefined;
    const [owners, promises] = await Promise.all([
      this.prisma.user.count({ where: { email, id: except } }),
      this.prisma.accountToken.count({
        where: { email, userId: except, purpose: 'RESTORE_EMAIL', usedAt: null, replacedAt: null, expiresAt: { gt: now } },
      }),
    ]);
    return owners + promises > 0;
  }

  create(dto: CreateUserDto): Promise<User> {
    return this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash: dto.passwordHash,
        displayName: dto.displayName,
        // role defaults to USER per schema
      },
    });
  }

  /** Deletes the account; favorites and the practice store go with it (onDelete: Cascade). */
  async deleteById(id: string): Promise<void> {
    await this.prisma.user.deleteMany({ where: { id } });
  }

  /**
   * Records the sign-in time. Callers fire and forget it, so it awaits the query itself (a Prisma query does not run
   * until it is awaited) and never rejects: a failure here must not fail the sign-in.
   */
  async touchLastLogin(userId: string): Promise<void> {
    try {
      await this.prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
    } catch (error) {
      this.logger.warn(`lastLoginAt not recorded: ${(error as Error).message}`);
    }
  }

  /** Every account for the desk, newest first, a page at a time. */
  async adminList({ page = 1, limit = 20 }: PaginationQueryDto): Promise<PaginatedResult<AdminUserRow>> {
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        select: ADMIN_USER_FIELDS,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count(),
    ]);
    return paginated(rows, page, limit, total);
  }
}
