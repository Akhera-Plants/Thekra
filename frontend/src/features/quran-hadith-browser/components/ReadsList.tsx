'use client';

import { useCallback, useMemo, useState } from 'react';
import { BookCheck, ChevronDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReadDoor } from '@thekra/practice-core';
import { Link } from '@/i18n/navigation';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { QueryErrorState } from '@/components/shared/feedback/QueryErrorState';
import { Button } from '@/components/shared/kit/button';
import { QuoteCard } from '@/components/shared/quote/QuoteCard';
import { QuoteCardSkeleton } from '@/components/shared/quote/QuoteCardSkeleton';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuoteFavoriteProps } from '@/features/favorites/hooks/useQuoteFavoriteProps';
import { usePracticeStore } from '@/features/practice/hooks/usePracticeStore';
import { useReadMarks } from '@/features/topic/hooks/useReadMarks';
import { formatDigits } from '@/lib/format/digits';
import { latestReadIds } from '@/lib/reading';
import { ApiError } from '@/lib/types/api';
import { useQuote } from '../hooks/useQuote';
import { useReadsFilter } from '../hooks/useReadsFilter';
import { ReadsFilter } from './ReadsFilter';

/** Texts shown at first and added by each «عرض المزيد». */
const PAGE_SIZE = 10;
const NOT_FOUND = 404;
const NO_IDS: readonly string[] = [];

interface ReadQuoteRowProps {
  id: string;
  read: boolean;
  onToggleRead: (id: string, read: boolean) => void;
  favoriteProps: ReturnType<typeof useQuoteFavoriteProps>;
}

/** One read text: a skeleton while it loads, a retry when it fails, nothing when it is no longer published. */
function ReadQuoteRow({ id, read, onToggleRead, favoriteProps }: ReadQuoteRowProps) {
  const lang = useLocale() === 'en' ? 'en' : 'ar';
  const { data: quote, isPending, isError, error, refetch } = useQuote(id, { lang });
  const handleRetry = useCallback(() => void refetch(), [refetch]);
  const handleToggleRead = useCallback((value: boolean) => onToggleRead(id, value), [id, onToggleRead]);
  if (isPending) return <QuoteCardSkeleton />;
  if (isError) {
    return error instanceof ApiError && error.status === NOT_FOUND ? null : <QueryErrorState error={error} onRetry={handleRetry} className="py-6" />;
  }
  return (
    <QuoteCard
      quote={quote}
      detailHref={`/quotes/${quote.id}`}
      clamp
      read={read}
      onToggleRead={handleToggleRead}
      {...favoriteProps(quote)}
    />
  );
}

/**
 * «المقروء» (owner 2026-12-11, as in the app): every text marked read, the latest mark first, with the topic pages' own
 * card (read mark, save, «عرض التفسير»). The marks live in this browser's practice store (a member's sync with the
 * account); each text is read through the public quote API. A text marked unread here keeps its place until the page is
 * opened again, so the card the member just pressed does not jump away. A text no longer published is left out.
 * The doors filter the whole list, not the cards on screen (`useReadsFilter`); when they cannot be known the list works
 * without them.
 */
export function ReadsList() {
  const t = useTranslations('reads.page');
  const snapshot = usePracticeStore();
  const reads = useReadMarks();
  const favoriteProps = useQuoteFavoriteProps();
  /** Texts unmarked on this page, with the time they had been marked read (their place in the list). */
  const [keptAt, setKeptAt] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [shown, setShown] = useState(PAGE_SIZE);
  const marks = snapshot?.store.reads;

  const ids = useMemo(() => {
    if (!snapshot) return null;
    const listed = (marks ?? []).flatMap((mark) => {
      if (mark.read) return [mark];
      const at = keptAt.get(mark.quoteId);
      return at ? [{ ...mark, read: true, updatedAt: at }] : [];
    });
    return latestReadIds(listed);
  }, [snapshot, marks, keptAt]);
  const { groups, group, topic, openIds, shownIds, setFilter, ...doors } = useReadsFilter(ids ?? NO_IDS, reads.ids);
  const countRead = (list: readonly string[]) => list.filter((id) => reads.isRead(id)).length;

  const handleToggleRead = useCallback(
    (id: string, value: boolean) => {
      const mark = marks?.find((m) => m.quoteId === id.toLowerCase());
      if (!value && mark?.read) setKeptAt((current) => new Map(current).set(mark.quoteId, mark.updatedAt));
      reads.setRead(id, value);
    },
    [marks, reads],
  );
  const handleShowMore = useCallback(() => setShown((count) => count + PAGE_SIZE), []);
  const handleFilter = useCallback(
    (door: ReadDoor | null, slug?: string | null) => {
      setShown(PAGE_SIZE);
      setFilter(door, slug);
    },
    [setFilter],
  );

  if (ids === null || doors.isLoadingList) {
    return (
      <div className="saved-list flex flex-col gap-8" aria-busy="true">
        <QuoteCardSkeleton />
        <QuoteCardSkeleton />
      </div>
    );
  }

  if (openIds.length === 0) {
    return (
      <div className="saved-list">
        <div className="empty-state" role="status">
          <BookCheck className="size-[34px]" aria-hidden />
          <h2>{t('empty')}</h2>
          <p>{t('emptyHint')}</p>
          <Link className="solid-button" href="/">
            {t('emptyAction')} <DirectionalArrow className="size-[18px]" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="saved-list flex flex-col gap-6">
      {doors.isLoadingDoors ? <Skeleton className="h-11 w-full max-w-md rounded-full" /> : null}
      {doors.isError ? <QueryErrorState error={doors.error} message={t('doorsError')} onRetry={() => void doors.refetch()} className="py-6" /> : null}
      <ReadsFilter groups={groups} total={countRead(openIds)} group={group} topic={topic} onChange={handleFilter} />
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {t('count', { count: formatDigits(countRead(shownIds)) })}
      </p>
      <ul className="flex flex-col gap-8 md:gap-9">
        {shownIds.slice(0, shown).map((id) => (
          <li key={id} className="min-w-0">
            <ReadQuoteRow id={id} read={reads.isRead(id)} onToggleRead={handleToggleRead} favoriteProps={favoriteProps} />
          </li>
        ))}
      </ul>
      {shownIds.length > shown ? (
        <div className="flex justify-center pt-2">
          <Button variant="outline" tone="neutral" icon={<ChevronDown aria-hidden />} iconPosition="end" onClick={handleShowMore}>
            {t('showMore')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
