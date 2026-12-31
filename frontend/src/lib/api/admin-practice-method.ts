/**
 * «منهجية الزلّات» numbers (owner 2026-12-21).
 * Backend:
 *   GET   /admin/practice-method
 *   PATCH /admin/practice-method  (the whole config; practice-core `validateMethodConfig` on the server)
 */
import type { MethodConfig } from '@thekra/practice-core';
import { apiGet, apiPatch } from '@/lib/api-client';
import type { PracticeMethodAdminDto } from '@/lib/types/admin';

export async function adminGetPracticeMethod(): Promise<{ data: PracticeMethodAdminDto }> {
  return apiGet<PracticeMethodAdminDto>('/admin/practice-method');
}

export async function adminUpdatePracticeMethod(config: MethodConfig): Promise<{ data: Pick<PracticeMethodAdminDto, 'config' | 'updatedAt'> }> {
  return apiPatch<Pick<PracticeMethodAdminDto, 'config' | 'updatedAt'>>('/admin/practice-method', { config });
}
