/**
 * «مراجعة التنبيهات» (owner, 2026-12-21). Backend: GET/POST /admin/notification-texts, PATCH/DELETE
 * /admin/notification-texts/:id, POST /admin/notification-texts/:id/approve, DELETE /admin/notification-texts/:id/draft,
 * PUT /admin/notification-texts/kinds/:kind. A text is a draft until approved; only approved words are served.
 */
import type { NotificationKind } from '@thekra/practice-core';
import { apiClient, apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api-client';
import type { AdminNotificationOverviewDto, AdminNotificationTextDto, ApiEnvelope, NotificationWordsDto } from '@/lib/types/api';

export async function adminNotificationOverview(): Promise<AdminNotificationOverviewDto> {
  return (await apiGet<AdminNotificationOverviewDto>('/admin/notification-texts')).data;
}

export async function adminSetNotificationKind(kind: NotificationKind, enabled: boolean): Promise<void> {
  await apiClient.put<ApiEnvelope<unknown>>(`/admin/notification-texts/kinds/${kind}`, { enabled });
}

export async function adminCreateNotificationText(body: { kind: NotificationKind; words: NotificationWordsDto; approve?: boolean }): Promise<AdminNotificationTextDto> {
  return (await apiPost<AdminNotificationTextDto>('/admin/notification-texts', body)).data;
}

export async function adminUpdateNotificationDraft(id: string, words: NotificationWordsDto): Promise<AdminNotificationTextDto> {
  return (await apiPatch<AdminNotificationTextDto>(`/admin/notification-texts/${id}`, { words })).data;
}

export async function adminApproveNotificationText(id: string): Promise<AdminNotificationTextDto> {
  return (await apiPost<AdminNotificationTextDto>(`/admin/notification-texts/${id}/approve`, {})).data;
}

export async function adminDiscardNotificationDraft(id: string): Promise<void> {
  return apiDelete(`/admin/notification-texts/${id}/draft`);
}

export async function adminDeleteNotificationText(id: string): Promise<void> {
  return apiDelete(`/admin/notification-texts/${id}`);
}
