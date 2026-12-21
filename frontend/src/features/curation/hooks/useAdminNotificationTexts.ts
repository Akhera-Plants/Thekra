'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { NotificationKind } from '@thekra/practice-core';
import {
  adminApproveNotificationText,
  adminCreateNotificationText,
  adminDeleteNotificationText,
  adminDiscardNotificationDraft,
  adminNotificationOverview,
  adminSetNotificationKind,
  adminUpdateNotificationDraft,
} from '@/lib/api/admin-notification-texts';
import { queryKeys } from '@/lib/query-keys';
import type { NotificationWordsDto } from '@/lib/types/api';

/** «مراجعة التنبيهات»: every kind with its switch, rule, built-in words and texts, and the library suggestions. */
export function useAdminNotificationOverview() {
  return useQuery({ queryKey: queryKeys.adminNotificationTexts, queryFn: adminNotificationOverview });
}

/** Every change of the page, each refreshing the overview and saying what happened. */
export function useNotificationTextMutations() {
  const qc = useQueryClient();
  const t = useTranslations('admin.notifications');
  const refresh = () => void qc.invalidateQueries({ queryKey: queryKeys.adminNotificationTexts });
  const onError = () => toast.error(t('saveError'));

  const setKind = useMutation({
    mutationFn: ({ kind, enabled }: { kind: NotificationKind; enabled: boolean; name: string }) => adminSetNotificationKind(kind, enabled),
    onSuccess: (_, { enabled, name }) => {
      refresh();
      toast.success(t(enabled ? 'resumedToast' : 'stoppedToast', { kind: name }));
    },
    onError,
  });
  const save = useMutation({
    mutationFn: ({ kind, id, words, approve }: { kind: NotificationKind; id?: string; words: NotificationWordsDto; approve?: boolean }) =>
      id ? adminUpdateNotificationDraft(id, words) : adminCreateNotificationText({ kind, words, approve }),
    onSuccess: (_, { approve }) => {
      refresh();
      toast.success(t(approve ? 'approvedToast' : 'savedToast'));
    },
    onError,
  });
  const approve = useMutation({
    mutationFn: adminApproveNotificationText,
    onSuccess: () => {
      refresh();
      toast.success(t('approvedToast'));
    },
    onError,
  });
  const discard = useMutation({ mutationFn: adminDiscardNotificationDraft, onSuccess: refresh, onError });
  const remove = useMutation({
    mutationFn: adminDeleteNotificationText,
    onSuccess: () => {
      refresh();
      toast.success(t('deletedToast'));
    },
    onError,
  });
  return { setKind, save, approve, discard, remove };
}
