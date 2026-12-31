import { useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { readTopics } from '@thekra/practice-core';
import { getQuoteTopics } from '@/lib/api/quotes';
import { queryKeys } from '@/lib/query-keys';

/** The topics of the texts of «المقروء», asked for all of them in one request. The filter stays while a new mark is added. */
export function useReadTopics(ids: readonly string[]) {
  const sorted = useMemo(() => [...ids].sort(), [ids]);
  return useQuery({
    queryKey: queryKeys.quotes.topics(sorted),
    queryFn: async () => readTopics(sorted, (await getQuoteTopics(sorted)).data),
    enabled: sorted.length > 0,
    placeholderData: keepPreviousData,
  });
}
