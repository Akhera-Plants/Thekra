import { useQuery } from '@tanstack/react-query';
import { getQuote } from '@/lib/api/quotes';
import { queryKeys } from '@/lib/query-keys';
import type { QuoteDetailQuery } from '@/lib/types/api';

/** One published text (`GET /v1/quotes/:id`), in the asked language. */
export function useQuote(id: string, query: QuoteDetailQuery = {}) {
  return useQuery({
    queryKey: [...queryKeys.quotes.detail(id), query.lang ?? null, query.includeAllTranslations ?? false] as const,
    queryFn: async () => (await getQuote(id, query)).data,
    enabled: Boolean(id),
  });
}
