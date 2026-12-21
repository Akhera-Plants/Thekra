'use client';

import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { getSearch } from '@/lib/api/search';
import { queryKeys } from '@/lib/query-keys';
import type { SearchType } from '@/lib/types/api';

const SEARCH_PAGE_SIZE = 20;
/** The CDN keeps a search for a minute; the page does not ask again sooner. */
const SEARCH_STALE_MS = 60_000;

/**
 * The global search as the user types: settles for 300 ms, cancels the request of an older query, keeps the previous
 * results while the next ones load, and pages the texts with the API's cursor.
 */
export function useGlobalSearch(rawQuery: string, type: SearchType, enabled: boolean) {
  const lang = useLocale() === 'en' ? 'en' : 'ar';
  const typed = rawQuery.trim();
  const query = useDebouncedValue(typed);
  const result = useInfiniteQuery({
    queryKey: queryKeys.search(query, type, lang),
    queryFn: ({ pageParam, signal }) =>
      getSearch({ q: query, type, lang, cursor: pageParam ?? undefined, limit: SEARCH_PAGE_SIZE }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta?.nextCursor ?? undefined,
    enabled: enabled && query.length > 0,
    placeholderData: keepPreviousData,
    staleTime: SEARCH_STALE_MS,
  });
  return { ...result, query, isDebouncing: typed !== query };
}
