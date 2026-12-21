import { BadRequestException } from '@nestjs/common';
import { DEFAULT_METHOD_CONFIG } from '@thekra/practice-core';
import { describe, expect, it } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { PracticeMethodService } from './practice-method.service.js';

/** An in-memory stand-in for the one settings row. */
function fakePrisma() {
  let row: { id: string; config: unknown; updatedAt: Date } | null = null;
  return {
    practiceMethodSettings: {
      findUnique: async () => row,
      upsert: async ({ create, update }: { create: { id: string; config: unknown }; update: { config: unknown } }) => {
        row = { id: create.id, config: row ? update.config : create.config, updatedAt: new Date('2026-12-22T10:00:00.000Z') };
        return row;
      },
    },
  } as unknown as PrismaService;
}

describe('PracticeMethodService («منهجية الزلّات» numbers)', () => {
  it('serves the practice-core defaults until the owner saves', async () => {
    const service = new PracticeMethodService(fakePrisma());
    expect(await service.current()).toEqual({ config: { ...DEFAULT_METHOD_CONFIG, milestones: [30, 70, 90] }, updatedAt: null });
  });

  it('saves a whole valid config and serves it', async () => {
    const service = new PracticeMethodService(fakePrisma());
    await service.adminUpdate({ ...DEFAULT_METHOD_CONFIG, consecutiveSlips: 4, milestones: [21, 60, 90] });
    const { config, updatedAt } = await service.current();
    expect(config).toMatchObject({ consecutiveSlips: 4, milestones: [21, 60, 90] });
    expect(updatedAt).toBe('2026-12-22T10:00:00.000Z');
  });

  it('refuses a broken config and keeps what was in force', async () => {
    const service = new PracticeMethodService(fakePrisma());
    await expect(service.adminUpdate({ ...DEFAULT_METHOD_CONFIG, graceDays: 0 })).rejects.toBeInstanceOf(BadRequestException);
    expect((await service.current()).config.graceDays).toBe(7);
  });
});
