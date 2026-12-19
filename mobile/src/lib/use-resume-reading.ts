/**
 * «تابع من حيث توقفت» on a topic list (Samah's notes, 2026-12; the website's `ResumeReading`): the text last opened in
 * this list (`reading-spots-store`), and a jump that loads the next pages until that text is in the list, then scrolls
 * its card to the top. A text no longer in the list is forgotten.
 */
import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react';
import type { SectionList } from 'react-native';
import { readingSpotOf } from '@thekra/practice-core';
import { useReadingSpotsStore } from '@/lib/stores/reading-spots-store';
import { sectionLocation, type TopicSection } from '@/lib/topics';
import type { QuoteDto } from '@/lib/types/api';

/** Tries after `scrollToLocation` fails for a card not measured yet (the list scrolls near it, then tries again). */
const SCROLL_RETRIES = 3;
const SCROLL_RETRY_MS = 120;

interface ResumeReadingOptions {
  /** practice-core `readingListKey`; none: nothing is read or kept. */
  list: string | undefined;
  sections: readonly TopicSection[];
  listRef: RefObject<SectionList<QuoteDto, TopicSection> | null>;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
}

export function useResumeReading({ list, sections, listRef, hasNextPage, isFetchingNextPage, fetchNextPage }: ResumeReadingOptions) {
  const hydrate = useReadingSpotsStore((s) => s.hydrate);
  const forget = useReadingSpotsStore((s) => s.forget);
  const remember = useReadingSpotsStore((s) => s.remember);
  const target = useReadingSpotsStore((s) => (list ? readingSpotOf(s.spots, list) : null));
  useEffect(() => {
    if (list) void hydrate();
  }, [list, hydrate]);

  const location = useMemo(() => (target ? sectionLocation(sections, target) : null), [sections, target]);
  const loaded = sections.reduce((n, s) => n + s.data.length, 0);
  /** A jump in progress: it goes on as each page arrives. */
  const isJumping = useRef(false);
  /** The number of texts when a page was last asked for: one request per page. */
  const requestedAt = useRef<number | null>(null);
  const tries = useRef(0);

  const scrollTo = useCallback(
    (at: { sectionIndex: number; itemIndex: number }) => listRef.current?.scrollToLocation({ ...at, viewPosition: 0 }),
    [listRef],
  );

  // One step: there, or ask for the next page, or forget the text when every page is here without it.
  const step = useCallback(() => {
    if (!isJumping.current || !target || !list) return;
    if (location) {
      isJumping.current = false;
      tries.current = 0;
      scrollTo(location);
      return;
    }
    if (isFetchingNextPage) return;
    if (hasNextPage) {
      if (requestedAt.current === loaded) return;
      requestedAt.current = loaded;
      void fetchNextPage();
      return;
    }
    isJumping.current = false;
    forget(list);
  }, [target, list, location, isFetchingNextPage, hasNextPage, loaded, fetchNextPage, forget, scrollTo]);

  useEffect(step, [step]);

  const resume = useCallback(() => {
    isJumping.current = true;
    requestedAt.current = null;
    step();
  }, [step]);

  /** For `SectionList.onScrollToIndexFailed`: scroll near the card by the average height, then try again. */
  const onScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      if (!location || tries.current >= SCROLL_RETRIES) return;
      tries.current += 1;
      listRef.current?.getScrollResponder()?.scrollTo({ y: info.averageItemLength * info.index, animated: false });
      setTimeout(() => scrollTo(location), SCROLL_RETRY_MS);
    },
    [location, listRef, scrollTo],
  );

  /** Remembers a text of this list as the last one opened. */
  const rememberOpened = useCallback((quoteId: string) => (list ? remember(list, quoteId) : undefined), [list, remember]);

  // Nothing to offer for the list's first text (the reader is already there).
  const isFirst = location?.sectionIndex === 0 && location.itemIndex === 1;
  return { canResume: Boolean(list && target) && !isFirst, resume, onScrollToIndexFailed, rememberOpened };
}
