import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY } from '../../common/decorators/roles.decorator.js';
import { JwtAuthGuard, RolesGuard } from '../../common/guards/admin.guard.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { UsersAdminController } from './users.admin.controller.js';
import { UsersService } from './users.service.js';

const ROW = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'tester@example.com',
  displayName: 'مختبر',
  role: 'USER',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  lastLoginAt: null,
};

function setup(total = 41) {
  const prisma = {
    user: {
      findMany: vi.fn().mockResolvedValue([ROW]),
      count: vi.fn().mockResolvedValue(total),
      update: vi.fn().mockResolvedValue(ROW),
    },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  return { prisma, service: new UsersService(prisma as unknown as PrismaService) };
}

describe('UsersService.adminList', () => {
  it('lists accounts newest first, one page at a time, with the total', async () => {
    const { prisma, service } = setup();
    const result = await service.adminList({ page: 3, limit: 20 });

    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: 40, take: 20 }),
    );
    expect(result.data).toEqual([ROW]);
    expect(result.meta).toMatchObject({ page: 3, limit: 20, total: 41, totalPages: 3, hasNext: false });
  });

  it('never reads the password hash', async () => {
    const { prisma, service } = setup();
    await service.adminList({});

    const { select } = prisma.user.findMany.mock.calls[0][0];
    expect(select).not.toHaveProperty('passwordHash');
    expect(Object.keys(select)).toEqual(['id', 'email', 'displayName', 'role', 'createdAt', 'lastLoginAt']);
  });
});

describe('UsersService.touchLastLogin', () => {
  it('runs the update itself, so a caller that does not await it still records the time', async () => {
    const { prisma, service } = setup();
    await service.touchLastLogin(ROW.id);

    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: ROW.id }, data: { lastLoginAt: expect.any(Date) } });
  });

  it('never fails the sign-in when the update fails', async () => {
    const { prisma, service } = setup();
    prisma.user.update.mockRejectedValueOnce(new Error('db down'));

    await expect(service.touchLastLogin(ROW.id)).resolves.toBeUndefined();
  });
});

describe('UsersAdminController', () => {
  it('is open to signed-in ADMIN accounts only', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, UsersAdminController)).toEqual([JwtAuthGuard, RolesGuard]);
    expect(Reflect.getMetadata(ROLES_KEY, UsersAdminController)).toEqual(['ADMIN']);
  });
});
