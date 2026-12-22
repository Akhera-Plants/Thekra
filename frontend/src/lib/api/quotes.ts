import type { QuoteTopicsAnswer } from '@thekra/practice-core';
import { apiGet, apiPost } from '@/lib/api-client';
import type { QuoteDetailDto, QuoteDetailQuery, QuoteDto, QuotesQuery } from '@/lib/types/api';

export async function getQuotes(query: QuotesQuery = {}) {
  return apiGet<QuoteDto[]>('/quotes', { params: query });
}

export async function getReminderOfTheDay(lang?: QuotesQuery['lang']) {
  return apiGet<QuoteDto | null>('/quotes/today', {
    params: lang ? { lang } : undefined,
  });
}

export async function getQuote(id: string, query: QuoteDetailQuery = {}) {
  return apiGet<QuoteDetailDto>(`/quotes/${id}`, { params: query });
}

/** The topics of many published texts at once (at most `READS_MAX` ids); only the ids are sent. */
export async function getQuoteTopics(ids: readonly string[]) {
  return apiPost<QuoteTopicsAnswer>('/quotes/topics', { ids });
}
