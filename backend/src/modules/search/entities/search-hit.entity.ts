import type { HadithGrade, QuoteType } from '@prisma/client';
import type { ISnippet } from '../../../common/text/search-key.js';

/** The filter chips of the search: all, texts, good deeds, sins, and topics (branches of faith and topic themes). */
export const SEARCH_TYPES = ['all', 'texts', 'good-deeds', 'sins', 'topics'] as const;
export type TSearchType = (typeof SEARCH_TYPES)[number];

/** Where a topic hit opens: `/sins/:slug`, `/good-deeds/:slug` (with `?theme=` for a theme), `/branches/:slug`. */
export interface ISearchRoute {
  section: 'sins' | 'good-deeds' | 'branches';
  /** A topic slug, or the branch number as text. */
  slug: string;
  theme: string | null;
}

export interface ISearchTopicHit {
  kind: 'sin' | 'good-deed' | 'branch' | 'theme';
  /** Unique within the response (`sin:<slug>`, `theme:<key>`, …). */
  id: string;
  titleAr: string;
  titleEn: string | null;
  /** The page a theme belongs to, or «الشعبة 12» for a branch; null for a sin or a good deed. */
  contextAr: string | null;
  contextEn: string | null;
  /** Published texts of the topic, when the list endpoint gives it. */
  quoteCount: number | null;
  route: ISearchRoute;
}

export interface ISearchTextHit {
  id: string;
  type: QuoteType;
  isAthar: boolean;
  grade: HadithGrade | null;
  sourceNameAr: string | null;
  sourceName: string;
  /** Verse: surah and ayah. */
  quran: { surahNumber: number | null; surahNameAr: string | null; surahName: string | null; ayahNumber: number | null } | null;
  /** Hadith or book: the printed reference («رقم 1»), when there is one. */
  reference: string | null;
  atharSpeakerAr: string | null;
  snippet: ISnippet;
}

export interface ISearchCounts {
  texts: number;
  goodDeeds: number;
  sins: number;
  topics: number;
}

export interface ISearchData {
  texts: ISearchTextHit[];
  goodDeeds: ISearchTopicHit[];
  sins: ISearchTopicHit[];
  topics: ISearchTopicHit[];
}

export interface ISearchMeta {
  /** The query as matched (folded); clients echo it in «لا نتائج لـ…». */
  query: string;
  type: TSearchType;
  /** Every chip's count. Only on a first page (no cursor): the counts do not change while scrolling. */
  counts: ISearchCounts | null;
  /** False when the query is one letter: texts are not searched, topics are. */
  textsSearched: boolean;
  nextCursor: string | null;
}
