import { BadRequestException, Injectable } from '@nestjs/common';
import { DEFAULT_METHOD_CONFIG, parseMethodConfig, validateMethodConfig, type MethodConfig } from '@thekra/practice-core';
import { PrismaService } from '../../prisma/prisma.service.js';

const ROW_ID = 'default';

/**
 * The numbers of «منهجية الزلّات» (owner 2026-12-21): the owner changes them at /v1/admin/practice-method and the apps
 * read them at /v1/practice/method, with no new release. No row: the practice-core defaults.
 */
@Injectable()
export class PracticeMethodService {
  constructor(private readonly prisma: PrismaService) {}

  /** The numbers in force: the stored row over the defaults (a field it lacks keeps its default). */
  async current(): Promise<{ config: MethodConfig; updatedAt: string | null }> {
    const row = await this.prisma.practiceMethodSettings.findUnique({ where: { id: ROW_ID } });
    return { config: parseMethodConfig(row?.config ?? null), updatedAt: row?.updatedAt.toISOString() ?? null };
  }

  /** For the admin form: what is in force and the defaults beside it. */
  async adminView(): Promise<{ config: MethodConfig; defaults: MethodConfig; updatedAt: string | null }> {
    return { ...(await this.current()), defaults: parseMethodConfig(DEFAULT_METHOD_CONFIG) };
  }

  async adminUpdate(raw: Record<string, unknown>): Promise<{ config: MethodConfig; updatedAt: string }> {
    const error = validateMethodConfig(raw);
    if (error) throw new BadRequestException({ code: 'PRACTICE_METHOD_INVALID', message: `Invalid config: ${error}`, details: { reason: error } });
    const config = parseMethodConfig(raw);
    const json = { ...config, milestones: [...config.milestones] };
    const row = await this.prisma.practiceMethodSettings.upsert({
      where: { id: ROW_ID },
      create: { id: ROW_ID, config: json },
      update: { config: json },
    });
    return { config, updatedAt: row.updatedAt.toISOString() };
  }
}
