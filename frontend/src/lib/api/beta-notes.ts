/**
 * Beta testers' notes (the «ملاحظة» button). Backend: /beta-notes, owned by the device key (and the account when
 * signed in, through the usual token).
 */
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api-client';
import type { IBetaNote, ICreateBetaNoteRequest, IUpdateBetaNoteRequest } from '@/lib/beta-notes/types';

export async function getMyBetaNotes(deviceKey: string, path: string): Promise<IBetaNote[]> {
  return (await apiGet<IBetaNote[]>('/beta-notes', { params: { deviceKey, path }, skipLang: true } as object)).data;
}

export async function createBetaNote(body: ICreateBetaNoteRequest): Promise<IBetaNote> {
  return (await apiPost<IBetaNote>('/beta-notes', body, { skipLang: true } as object)).data;
}

export async function updateBetaNote(id: string, body: IUpdateBetaNoteRequest): Promise<IBetaNote> {
  return (await apiPatch<IBetaNote>(`/beta-notes/${id}`, body, { skipLang: true } as object)).data;
}

export async function deleteBetaNote(id: string, deviceKey: string): Promise<void> {
  await apiDelete(`/beta-notes/${id}`, { params: { deviceKey }, skipLang: true } as object);
}
