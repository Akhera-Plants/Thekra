'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { AdminNotificationKindDto } from '@/lib/types/api';
import { NOTIFICATION_KIND_ORDER, waitingCount } from '../../lib/notification-texts';
import { useAdminNotificationOverview } from '../../hooks/useAdminNotificationTexts';
import { PageHeader } from '../kit/PageHeader';
import { NotificationKindSection } from './NotificationKindSection';
import { NotificationTextDialog, type INotificationTextDraft } from './NotificationTextDialog';

/**
 * «مراجعة التنبيهات» (owner, 2026-12-21): every notification the app and the site send, as a phone shows it, with a
 * switch per kind for everyone. New or edited words wait for the owner's approval; until then the previous words go out.
 */
export function NotificationsReviewView() {
  const t = useTranslations('admin.notifications');
  const { data, isLoading, isError, refetch } = useAdminNotificationOverview();
  const [editing, setEditing] = useState<{ kind: AdminNotificationKindDto; draft: INotificationTextDraft } | null>(null);
  const kinds = NOTIFICATION_KIND_ORDER.flatMap((key) => data?.kinds.find((k) => k.kind === key) ?? []);
  const waiting = data ? waitingCount(data.kinds) : 0;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('title')} description={t('helper')} meta={waiting > 0 ? t('waitingCount', { count: waiting }) : undefined} />
      {isLoading ? (
        <div className="flex flex-col gap-6" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : null}
      {isError ? (
        <div role="alert" className="flex flex-col items-start gap-3 text-sm">
          <p>{t('loadError')}</p>
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : null}
      {kinds.map((kind) => (
        <NotificationKindSection
          key={kind.kind}
          kind={kind}
          suggestions={(data?.suggestions ?? []).filter((s) => s.kind === kind.kind)}
          onEdit={(k, draft) => setEditing({ kind: k, draft })}
        />
      ))}
      {editing ? (
        <NotificationTextDialog
          key={editing.draft.id ?? 'new'}
          kind={editing.kind}
          name={t(`kinds.${editing.kind.kind}.name`)}
          initial={editing.draft}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
