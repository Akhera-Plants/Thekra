import { useEffect, useState } from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiGet } from '../api-client';
import { queryKeys } from '../query-keys';
import type { LocaleCode } from '../types/enums';
import type { SearchMeta, SearchResponse, SearchType } from '../types/api';

/** Wait after the last key press before asking the API (the web search waits the same). */
const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_PAGE_SIZE = 20;
/** The CDN keeps a search for a minute; the app does not ask again sooner. */
const SEARCH_STALE_MS = 60_000;

export interface SearchParams {
  q: string;
  type: SearchType;
  lang: LocaleCode;
  cursor?: string;
  limit?: number;
}

/** One page of the global search. `signal` cancels it when the query changes before it answers. */
export async function fetchSearch(params: SearchParams, signal?: AbortSignal) {
  const response = await apiGet<SearchResponse>('/search', { params, signal });
  return { data: response.data, meta: response.meta as unknown as SearchMeta };
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * The global search as the user types: waits SEARCH_DEBOUNCE_MS, cancels the request of an older query, keeps the
 * previous results on screen while the next ones load, and pages the texts with the API's cursor.
 */
export function useGlobalSearch(rawQuery: string, type: SearchType) {
  const { i18n } = useTranslation();
  const lang: LocaleCode = i18n.language === 'en' ? 'en' : 'ar';
  const typed = rawQuery.trim();
  const query = useDebouncedValue(typed, SEARCH_DEBOUNCE_MS);
  const result = useInfiniteQuery({
    queryKey: queryKeys.search(query, type, lang),
    queryFn: ({ pageParam, signal }) =>
      fetchSearch({ q: query, type, lang, cursor: pageParam ?? undefined, limit: SEARCH_PAGE_SIZE }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta?.nextCursor ?? undefined,
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
    staleTime: SEARCH_STALE_MS,
  });
  return { ...result, query, isDebouncing: typed !== query };
}
