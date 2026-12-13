/** Beta testers' notes. Backend: /v1/beta-notes, owned by the install's device key (and the account when signed in). */
import { apiClient, apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api-client';
import type { BetaNote, BetaNoteDraft, CreateBetaNoteRequest } from '@/lib/types/beta-notes';

/** The notes endpoints take no `?lang=` (their query DTOs refuse unknown fields). */
const NO_LANG = { skipLang: true } as object;

export const BETA_NOTE_KINDS = ['LOOK', 'WORDING', 'BUG', 'IDEA'] as const;
/** The server keeps a screenshot up to 280 000 base64 characters (about 200 KB of JPEG). */
export const BETA_NOTE_SCREENSHOT_MAX = 280_000;

export async function getMyBetaNotes(deviceKey: string, path: string): Promise<BetaNote[]> {
  return (await apiGet<BetaNote[]>('/beta-notes', { params: { deviceKey, path }, skipLang: true } as object)).data;
}

export async function createBetaNote(body: CreateBetaNoteRequest): Promise<BetaNote> {
  return (await apiPost<BetaNote>('/beta-notes', body, NO_LANG)).data;
}

export async function updateBetaNote(id: string, deviceKey: string, draft: BetaNoteDraft): Promise<BetaNote> {
  return (await apiPatch<BetaNote>(`/beta-notes/${id}`, { ...draft, deviceKey }, NO_LANG)).data;
}

export async function deleteBetaNote(id: string, deviceKey: string): Promise<void> {
  await apiDelete(`/beta-notes/${id}`, { params: { deviceKey }, skipLang: true } as object);
}

export async function uploadBetaNoteScreenshot(id: string, deviceKey: string, jpegBase64: string): Promise<void> {
  await apiClient.put(`/beta-notes/${id}/screenshot`, { deviceKey, type: 'image/jpeg', image: jpegBase64 }, NO_LANG);
}
