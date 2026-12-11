'use client';

/**
 * CircleReportsView — «بلاغات الصحبة» (round 8, B5; owner decision Q7).
 * What members reported (a member or a message, with the words as they were at report time), why, and when.
 * One action: «تمّت المعالجة». Nothing is removed or blocked from here; the owner decides outside the list.
 */

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { formatDigits } from '@/lib/format/digits';
import type { CircleReportDto, CircleReportStatusFilter } from '@/lib/types/admin';
import { useCircleReports, useSetCircleReportStatus } from '../../hooks/useAdminCircleReports';
import { PageHeader } from '../kit/PageHeader';
import { StatusBadge } from '../kit/StatusBadge';
import { formatCount } from '../kit/format';
import { MessageSnapshot } from './MessageSnapshot';

/** The three facts every report card lists, for its skeleton. */
const REPORT_FACTS = ['circle', 'reported', 'reporter'] as const;

function formatDate(iso: string, locale: string): string {
  return formatDigits(
    new Date(iso).toLocaleDateString(locale === 'en' ? 'en-GB' : 'ar-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }),
  );
}

export function CircleReportsView() {
  const t = useTranslations('admin.circleReports');
  const tTable = useTranslations('admin.table');
  const [status, setStatus] = useState<CircleReportStatusFilter>('open');
  const list = useCircleReports(status);
  const setReportStatus = useSetCircleReportStatus();

  const pages = list.data?.pages ?? [];
  const rows = pages.flatMap((page) => page.data);
  const counts = pages[0]?.counts;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} description={t('description')} />
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={status}
        onValueChange={(value) => value && setStatus(value as CircleReportStatusFilter)}
        className="self-start"
      >
        <ToggleGroupItem value="open" className="gap-2 px-3">
          {t('tabOpen')}
          <span className="text-xs text-muted-foreground tabular-nums">{counts ? formatCount(counts.open) : ''}</span>
        </ToggleGroupItem>
        <ToggleGroupItem value="handled" className="gap-2 px-3">
          {t('tabHandled')}
          <span className="text-xs text-muted-foreground tabular-nums">{counts ? formatCount(counts.handled) : ''}</span>
        </ToggleGroupItem>
      </ToggleGroup>

      {list.isLoading ? (
        <ReportCardSkeletons count={3} />
      ) : list.isError ? (
        <ErrorState message={t('loadError')} retryLabel={tTable('retry')} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState message={status === 'open' ? t('emptyOpen') : t('emptyHandled')} />
      ) : (
        <ul className="flex flex-col gap-3" aria-label={t('title')}>
          {rows.map((report) => (
            <ReportCard
              key={report.id}
              report={report}
              busy={setReportStatus.isPending}
              onToggle={() => setReportStatus.mutate({ id: report.id, status: report.status === 'open' ? 'handled' : 'open' })}
            />
          ))}
        </ul>
      )}

      {list.hasNextPage && list.isFetchingNextPage ? <ReportCardSkeletons count={2} /> : null}
      {list.hasNextPage && !list.isFetchingNextPage ? (
        <Button variant="outline" className="self-center" onClick={() => void list.fetchNextPage()}>
          {t('more')}
        </Button>
      ) : null}
    </div>
  );
}

function ReportCard({ report, busy, onToggle }: { report: CircleReportDto; busy: boolean; onToggle: () => void }) {
  const t = useTranslations('admin.circleReports');
  const locale = useLocale();
  const handled = report.status === 'handled';

  return (
    <li className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <StatusBadge
            tone={handled ? 'quiet' : report.reason === 'harassment' || report.reason === 'offensive' ? 'danger' : 'caution'}
            label={t(`reasons.${report.reason}`)}
            size="md"
          />
          <span className="text-sm text-muted-foreground">{report.kind === 'member' ? t('kindMember') : t('kindMessage')}</span>
          {report.reportsAboutSame > 1 ? (
            <span className="text-sm text-destructive">{t('sameAccount', { count: formatCount(report.reportsAboutSame) })}</span>
          ) : null}
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">{formatDate(report.createdAt, locale)}</span>
      </div>

      {report.message ? <MessageSnapshot snapshot={report.message.snapshot} /> : null}

      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <Fact label={t('circle')} value={report.circle.name || '—'} />
        <Fact
          label={t('reported')}
          value={report.reported.name}
          hint={report.reported.stillMember ? t('stillMember') : t('leftCircle')}
        />
        <Fact label={t('reporter')} value={report.reporter.name} />
      </dl>

      {report.note ? (
        <p className="max-w-prose text-sm text-pretty">
          <span className="font-medium text-muted-foreground">{t('note')}: </span>
          <span dir="auto">{report.note}</span>
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
        <span className="text-xs text-muted-foreground">
          {handled && report.handledAt ? t('handledOn', { date: formatDate(report.handledAt, locale) }) : ''}
        </span>
        <Button variant="outline" size="sm" className="desk-press" disabled={busy} onClick={onToggle}>
          {handled ? t('reopen') : t('handle')}
        </Button>
      </div>
    </li>
  );
}

/** Placeholders in ReportCard's geometry (badge row and date, three facts, the action row), with the shared sweep. */
function ReportCardSkeletons({ count }: { count: number }) {
  const tFeedback = useTranslations('feedback');
  return (
    <div className="flex flex-col gap-3">
      <span role="status" className="sr-only">
        {tFeedback('loading')}
      </span>
      {Array.from({ length: count }, (_, index) => (
        <div key={`report-skeleton-${index}`} aria-hidden className="card-skeleton flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="card-skeleton__bar h-6 w-20 rounded-full" />
              <span className="card-skeleton__bar h-3.5 w-16 rounded-full" />
            </div>
            <span className="card-skeleton__bar h-3 w-24 rounded-full" />
          </div>
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
            {REPORT_FACTS.map((fact) => (
              <div key={fact} className="flex flex-col gap-1.5">
                <span className="card-skeleton__bar h-3 w-14 rounded-full" />
                <span className="card-skeleton__bar h-4 w-28 rounded-full" />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-end border-t border-border/70 pt-3">
            <span className="card-skeleton__bar h-7 w-24 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Fact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium break-words" dir="auto">
        {value}
        {hint ? <span className="ms-2 text-xs font-normal text-muted-foreground">{hint}</span> : null}
      </dd>
    </div>
  );
}
