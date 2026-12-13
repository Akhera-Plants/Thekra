'use client';

/**
 * BetaNotesView — «ملاحظات المختبِرين». What testers wrote with the «ملاحظة» button on the site and the app: the page,
 * what they marked (the element's text on the web, a point on the screen in the app), the note, and the screenshot
 * when there is one. One action: the note's status.
 */

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { BETA_NOTE_STATUSES } from '@/lib/beta-notes/constants';
import type { IAdminBetaNote, IAdminBetaNoteAnchor, TBetaNoteStatus } from '@/lib/beta-notes/types';
import { formatDigits } from '@/lib/format/digits';
import { useAdminBetaNotes, useBetaNoteScreenshot, useSetBetaNoteStatus } from '../../hooks/useAdminBetaNotes';
import { PageHeader } from '../kit/PageHeader';
import { StatusBadge } from '../kit/StatusBadge';

const ALL = 'all';

function formatDate(iso: string, locale: string): string {
  return formatDigits(
    new Date(iso).toLocaleString(locale === 'en' ? 'en-GB' : 'ar-u-nu-latn', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }),
  );
}

export function BetaNotesView() {
  const t = useTranslations('admin.betaNotes');
  const tTable = useTranslations('admin.table');
  const tFeedback = useTranslations('feedback');
  const [status, setStatus] = useState<TBetaNoteStatus | undefined>('NEW');
  const list = useAdminBetaNotes(status);
  const rows = list.data?.pages.flatMap((page) => page.data) ?? [];

  const handleStatusFilter = (value: string) => {
    if (value) setStatus(value === ALL ? undefined : (value as TBetaNoteStatus));
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} description={t('description')} />
      <ToggleGroup type="single" variant="outline" size="sm" value={status ?? ALL} onValueChange={handleStatusFilter} className="flex-wrap self-start">
        {BETA_NOTE_STATUSES.map((item) => (
          <ToggleGroupItem key={item} value={item} className="px-3">
            {t(`statuses.${item}`)}
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem value={ALL} className="px-3">
          {t('all')}
        </ToggleGroupItem>
      </ToggleGroup>

      {list.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          {tFeedback('loading')}
        </p>
      ) : list.isError ? (
        <ErrorState message={t('loadError')} retryLabel={tTable('retry')} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState message={t('empty')} />
      ) : (
        <ul className="flex flex-col gap-3" aria-label={t('title')}>
          {rows.map((note) => (
            <NoteCard key={note.id} note={note} />
          ))}
        </ul>
      )}

      {list.hasNextPage ? (
        <Button variant="outline" className="self-center" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          {t('more')}
        </Button>
      ) : null}
    </div>
  );
}

function NoteCard({ note }: { note: IAdminBetaNote }) {
  const t = useTranslations('admin.betaNotes');
  const locale = useLocale();
  const setNoteStatus = useSetBetaNoteStatus();
  const [isScreenshotShown, setIsScreenshotShown] = useState(false);

  return (
    <li className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <StatusBadge tone={note.kind === 'BUG' ? 'danger' : 'neutral'} label={t(`kinds.${note.kind}`)} size="md" />
          <span className="text-sm text-muted-foreground">{t(`platforms.${note.platform}`)}</span>
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">{formatDate(note.createdAt, locale)}</span>
      </div>

      <p className="max-w-prose text-[0.9375rem] leading-7 whitespace-pre-line text-pretty" dir="auto">
        {note.body}
      </p>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <Fact label={t('page')} value={note.path} isLtr />
        <Fact
          label={t('screen')}
          value={note.viewport ? formatDigits(`${note.viewport.width}×${note.viewport.height}`) : '—'}
          hint={note.appVersion ?? undefined}
          isLtr
        />
        <Fact label={t('tester')} value={note.device} hint={note.userId ? t('signedIn') : t('guest')} isLtr />
      </dl>

      <div className="flex flex-col gap-1.5 text-sm">
        <span className="text-xs text-muted-foreground">{t('marked')}</span>
        <ul className="flex flex-col gap-1">
          {note.anchors.map((anchor, index) => (
            <li key={`${note.id}-anchor-${index}`} className="rounded-md bg-muted/60 px-2.5 py-1.5" dir="auto">
              <AnchorLabel anchor={anchor} />
            </li>
          ))}
        </ul>
      </div>

      {note.hasScreenshot ? (
        <div className="flex flex-col items-start gap-3">
          <Button variant="outline" size="sm" onClick={() => setIsScreenshotShown((shown) => !shown)}>
            {isScreenshotShown ? t('hideScreenshot') : t('showScreenshot')}
          </Button>
          {isScreenshotShown ? <Screenshot id={note.id} /> : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border/70 pt-3">
        <Select
          value={note.status}
          disabled={setNoteStatus.isPending}
          onValueChange={(value) => setNoteStatus.mutate({ id: note.id, status: value as TBetaNoteStatus })}
        >
          <SelectTrigger size="sm" aria-label={t('statusLabel')} className="min-w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BETA_NOTE_STATUSES.map((item) => (
              <SelectItem key={item} value={item}>
                {t(`statuses.${item}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </li>
  );
}

function AnchorLabel({ anchor }: { anchor: IAdminBetaNoteAnchor }) {
  const t = useTranslations('admin.betaNotes');
  if (anchor.x !== undefined && anchor.y !== undefined) {
    return t('point', { x: Math.round(anchor.x * 100), y: Math.round(anchor.y * 100) });
  }
  return anchor.text || anchor.selector || '—';
}

function Screenshot({ id }: { id: string }) {
  const t = useTranslations('admin.betaNotes');
  const tFeedback = useTranslations('feedback');
  const { url, isLoading, isError } = useBetaNoteScreenshot(id, true);
  if (isError) return <p className="text-sm text-destructive">{t('screenshotError')}</p>;
  if (isLoading || !url) return <p className="text-sm text-muted-foreground">{tFeedback('loading')}</p>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a private blob: URL, which next/image cannot optimise
    <img src={url} alt={t('screenshotAlt')} className="max-h-[70dvh] w-auto max-w-full rounded-lg border border-border" />
  );
}

function Fact({ label, value, hint, isLtr }: { label: string; value: string; hint?: string; isLtr?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium break-words">
        <span dir={isLtr ? 'ltr' : 'auto'}>{value}</span>
        {hint ? <span className="ms-2 text-xs font-normal text-muted-foreground">{hint}</span> : null}
      </dd>
    </div>
  );
}
