import { apiGet } from '@/lib/api-client';
import type { SearchMeta, SearchResponse, SearchType } from '@/lib/types/api';
import type { LocaleCode } from '@/lib/types/enums';

export interface SearchParams {
  q: string;
  type: SearchType;
  lang: LocaleCode;
  cursor?: string;
  limit?: number;
}

/** One page of the global search (`GET /v1/search`). `signal` cancels it when the query changes first. */
export async function getSearch(params: SearchParams, signal?: AbortSignal) {
  const response = await apiGet<SearchResponse>('/search', { params, signal });
  return { data: response.data, meta: response.meta as unknown as SearchMeta };
}
