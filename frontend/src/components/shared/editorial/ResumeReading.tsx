'use client';

import { useCallback, useEffect, useRef } from 'react';
import { History } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/shared/kit/button';
import { useReadingSpot } from '@/features/topic/hooks/useReadMarks';
import { cn } from '@/lib/utils';

interface ResumeReadingProps {
  /** practice-core `readingListKey` of this list. */
  list: string;
  /** The ids of the cards on the page now, in order. */
  itemIds: readonly string[];
  canShowMore: boolean;
  loadingMore: boolean;
  onShowMore: () => void;
  /** Asks the list to open the other wordings that hold this text (it is loaded but its card is not shown). */
  onReveal: (quoteId: string) => void;
}

/** A card's article, found from its text's id (QuoteCard: `quote-<id>-text`). */
function cardOf(quoteId: string): HTMLElement | null {
  return document.getElementById(`quote-${quoteId}-text`)?.closest('article') ?? null;
}

/**
 * «تابع من حيث توقفت» (Samah's notes, 2026-12): a quiet button over a list when the reader opened one of its texts
 * before. It loads the next pages until that text is on the page, then brings its card to the top and moves the focus
 * to its reader link. A text no longer in the list is forgotten and the button goes. Nothing shows for the first text
 * (the reader is already there).
 */
export function ResumeReading({ list, itemIds, canShowMore, loadingMore, onShowMore, onReveal }: ResumeReadingProps) {
  const t = useTranslations('reads');
  const arabic = useLocale() === 'ar';
  const { quoteId: target, forget } = useReadingSpot(list);
  const targetId = target ? (itemIds.find((id) => id.toLowerCase() === target) ?? null) : null;
  /** A jump in progress: it goes on as each page arrives (a ref: the pages, not this flag, re-render the list). */
  const isJumping = useRef(false);
  /** The number of cards when a page was last asked for: one request per page. */
  const requestedAt = useRef<number | null>(null);
  /** The list was asked to open the wordings that hold the text. */
  const isRevealing = useRef(false);

  // One step of the jump: there, or ask for the next page, or forget the text when every page is here without it.
  const step = useCallback(() => {
    if (!isJumping.current || !target) return;
    if (targetId) {
      const card = cardOf(targetId);
      if (!card && !isRevealing.current) {
        // Loaded under a closed «وروي بألفاظ أخرى»: open it, and go on once its card is on the page.
        isRevealing.current = true;
        onReveal(target);
        return;
      }
      isJumping.current = false;
      isRevealing.current = false;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      card?.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
      card?.querySelector<HTMLElement>('a[href]')?.focus({ preventScroll: true });
      return;
    }
    if (loadingMore) return;
    if (canShowMore) {
      // Asked already for this many cards: the page is on its way.
      if (requestedAt.current === itemIds.length) return;
      requestedAt.current = itemIds.length;
      onShowMore();
      return;
    }
    // Every page is here and the text is not: it left this list.
    isJumping.current = false;
    forget();
  }, [target, targetId, loadingMore, canShowMore, itemIds.length, onShowMore, onReveal, forget]);

  // After every render of the list (a new page, opened wordings), a jump in progress moves on.
  useEffect(step);

  const handleResume = useCallback(() => {
    isJumping.current = true;
    requestedAt.current = null;
    isRevealing.current = false;
    step();
  }, [step]);

  if (!target || itemIds[0]?.toLowerCase() === target) return null;
  return (
    <div className={cn('text-sm font-medium', arabic && 'font-arabic-ui')}>
      <Button
        type="button"
        variant="ghost"
        tone="primary"
        size="sm"
        icon={<History aria-hidden />}
        onClick={handleResume}
        className="-ms-3"
      >
        {t('resume')}
      </Button>
    </div>
  );
}
