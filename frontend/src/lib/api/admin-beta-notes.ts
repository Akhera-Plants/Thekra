/** The desk's «ملاحظات المختبِرين». Backend: GET /admin/beta-notes, PATCH /admin/beta-notes/:id, GET …/:id/screenshot. */
import { apiClient, apiGet, apiPatch } from '@/lib/api-client';
import type { PageMeta } from '@/lib/types/api';
import type { IAdminBetaNote, IAdminBetaNotesQuery, TBetaNoteStatus } from '@/lib/beta-notes/types';

export async function getAdminBetaNotes(query: IAdminBetaNotesQuery): Promise<{ data: IAdminBetaNote[]; meta?: PageMeta }> {
  return apiGet<IAdminBetaNote[]>('/admin/beta-notes', { params: query, skipLang: true } as object);
}

export async function setBetaNoteStatus(id: string, status: TBetaNoteStatus): Promise<void> {
  await apiPatch(`/admin/beta-notes/${id}`, { status }, { skipLang: true } as object);
}

/** The screenshot needs the owner's token, so it is fetched as a blob rather than linked from an <img>. */
export async function getBetaNoteScreenshot(id: string): Promise<Blob> {
  const response = await apiClient.get<Blob>(`/admin/beta-notes/${id}/screenshot`, { responseType: 'blob', skipLang: true } as object);
  return response.data;
}
