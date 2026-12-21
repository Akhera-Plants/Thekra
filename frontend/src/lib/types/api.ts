/**
 * Hand-written mirrors of the backend DTOs.
 * Contract: docs/plan/backend-plan.md §3.1 (shared response shapes).
 */

import type {
  HadithGrade,
  LocaleCode,
  QuoteOrigin,
  QuoteType,
  SinRank,
  SourceType,
  TagCategory,
} from './enums';
import type { PracticeHabit, PracticeOccasion } from './practice';
import type {
  NotificationKind,
  NotificationTextField,
  NotificationTextRule,
  SearchCounts,
  SearchRow,
  SearchTopicRoute,
  SearchType,
} from '@thekra/practice-core';

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  locale?: LocaleCode | string;
  [key: string]: unknown;
}

export interface ApiEnvelope<T> {
  data: T;
  meta?: PageMeta;
}

/** Field-level validation detail from backend-plan §2.5. */
export interface ApiValidationDetail {
  field: string;
  constraint: string;
  message: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: ApiValidationDetail[] | null;
  path?: string;
  method?: string;
  requestId?: string;
  timestamp?: string;
}

/**
 * What went wrong, independent of the transport:
 * - `network`: no HTTP response (offline, DNS, refused, or a CORS block: browsers hide which)
 * - `timeout`: no answer in time
 * - `http`: the API answered with a non-2xx status
 * - `validation`: the API rejected the input (400/422 with field details)
 * - `parse`: a 2xx answer that is not the expected envelope
 */
export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'validation' | 'parse';

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly details: ApiValidationDetail[] | null;
  readonly requestId?: string;
  /** Method and path (no origin, no query values) for logs; never shown to visitors. */
  readonly endpoint?: string;

  constructor(args: {
    code: string;
    message: string;
    status: number;
    kind?: ApiErrorKind;
    details?: ApiValidationDetail[] | null;
    requestId?: string;
    endpoint?: string;
    cause?: unknown;
  }) {
    super(args.message, args.cause === undefined ? undefined : { cause: args.cause });
    this.name = 'ApiError';
    this.code = args.code;
    this.status = args.status;
    this.kind = args.kind ?? (args.status === 0 ? 'network' : 'http');
    this.details = args.details ?? null;
    this.requestId = args.requestId;
    this.endpoint = args.endpoint;
  }
}

export interface QuoteSourceDto {
  id: string;
  name: string;
  nameAr: string | null;
  type: SourceType;
  author: string | null;
  authorAr: string | null;
  isExternalApi: boolean;
  apiProvider: string | null;
}

export interface QuoteTagDto {
  id: string;
  slug: string;
  name: string;
  nameAr: string | null;
  category: TagCategory;
}

export interface QuoteDto {
  id: string;
  type: QuoteType;
  origin: QuoteOrigin;
  textAr: string;
  translation: { languageCode: string; text: string } | null;
  quran: {
    surahNumber: number | null;
    surahName: string | null;
    surahNameAr: string | null;
    ayahNumber: number | null;
  } | null;
  hadith: {
    narrator: string | null;
    narratorAr: string | null;
    grade: HadithGrade | null;
    reference: string | null;
    /** True when the grade is a sunan tahqiq, not Bukhari or Muslim. */
    outsideSahihayn: boolean;
  } | null;
  book: {
    bookTitle: string | null;
    author: string | null;
    pageOrChapter: string | null;
  } | null;
  citation: {
    volume: string | null;
    page: string | null;
    gradeAuthority: string | null;
    gradeReference: string | null;
    alsoIn?: string | null;
  };
  source: QuoteSourceDto;
  tags: QuoteTagDto[];
  isAthar?: boolean;
  atharSpeakerKey?: string | null;
  atharSpeakerAr?: string | null;
  /** Story with the chain cut. The card shows this, never the isnad. */
  atharTextAr?: string | null;
  /** SAID → «— speaker». NARRATED → «رواه speaker». */
  atharAttributionKind?: 'SAID' | 'NARRATED' | null;
  external: { apiProvider: string | null; externalId: string | null } | null;
  /** A hadith only: the verse wordings it quotes, as exact slices of `textAr` (drawn between ﴿ ﴾). */
  quotedVerses?: string[];
  isFavorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TopicPairDto {
  avoid: string;
  do: string;
  titleAr: string;
  titleEn: string;
}

/** «الميزان» (redesign §4.5): the texts that open a topic page; `top` = the topic's top-ranked text (no curated ids). */
export interface MizanDto {
  source: 'curated' | 'top';
  items: QuoteDto[];
}

export interface SinDto {
  id: string;
  name: string;
  nameAr: string;
  slug: string;
  category: string | null;
  description: string | null;
  descriptionAr: string | null;
  rank: SinRank | null;
  rankReference: string | null;
  rankSource: { id: string; name: string; nameAr: string | null } | null;
  domainKey?: string | null;
  taxonomyOrder?: number | null;
  isContemporary?: boolean;
  pair?: TopicPairDto | null;
  quoteCount: number;
  createdAt: string;
  updatedAt: string;
  branches?: { number: number; titleAr: string; title?: string | null }[];
  /** «تخفَّف» program for this sin (sin-programs.yaml). Optional until every API deploy sends it. */
  program?: { available: boolean; category: 'haqq_allah' | 'haqq_ibad' | null } | null;
  /** Detail only: «الميزان». Optional until every API deploy sends it. */
  mizan?: MizanDto | null;
}

export interface GoodDeedSummaryDto {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  reward: string | null;
  rewardAr: string | null;
}

export interface GoodDeedDto {
  id: string;
  name: string;
  nameAr: string;
  slug: string;
  category: string | null;
  description: string | null;
  descriptionAr: string | null;
  reward: string | null;
  rewardAr: string | null;
  oppositeSin: {
    id: string;
    slug: string;
    name: string;
    nameAr: string;
  } | null;
  domainKey?: string | null;
  taxonomyOrder?: number | null;
  isContemporary?: boolean;
  pair?: TopicPairDto | null;
  quoteCount: number;
  createdAt: string;
  updatedAt: string;
  branches?: { number: number; titleAr: string; title?: string | null }[];
  /**
   * Detail only: the reminder habits and sunnah occasions of this deed (deed-schedules.yaml). Optional until every
   * API deploy sends it.
   */
  schedule?: { habits: PracticeHabit[]; occasions: PracticeOccasion[] } | null;
  /** Detail only: «الميزان». Optional until every API deploy sends it. */
  mizan?: MizanDto | null;
}

export interface QuoteLinkDto {
  id: string;
  relevanceScore: number | null;
  note: string | null;
  classifiedBy?: string;
  band?: 'ayah' | 'sahihayn' | 'other';
}

export interface TopicText {
  link: QuoteLinkDto;
  quote: QuoteDto;
}

export interface TopicGroup {
  slug: string;
  name?: string | null;
  nameAr: string;
  side: 'AVOID' | 'DO';
  items: TopicText[];
}

export interface SinQuotesResponse {
  sin: Pick<
    SinDto,
    | 'id'
    | 'slug'
    | 'name'
    | 'nameAr'
    | 'rank'
    | 'description'
    | 'descriptionAr'
  >;
  items: TopicText[];
  companion?: { items: TopicText[] };
  derived?: TopicGroup[];
  alternatives: GoodDeedSummaryDto[];
}

export interface CountsByKind {
  all: number;
  verse: number;
  hadith: number;
  athar: number;
}

/** One theme chip of a topic page (counts cover the whole page, deduped). */
export interface TopicThemeCount {
  key: string;
  ar: string;
  en: string;
  count: number;
}

export interface SinQuotesMeta extends PageMeta {
  ordering?: string;
  countsByType?: Partial<Record<QuoteType, number>>;
  countsByKind?: CountsByKind;
  appliedGrades?: HadithGrade[];
  themes?: TopicThemeCount[];
  /** The applied theme key, or null when none (or unknown) was requested. */
  theme?: string | null;
}

/** GET /topic-themes — the catalogue search index. */
export interface TopicThemeIndexEntry {
  key: string;
  ar: string;
  en: string;
  terms: string[];
  topic: { slug: string; side: 'AVOID' | 'DO' };
  pages: { sins: string | null; goodDeeds: string | null };
  pageTitleAr: string;
  pageTitleEn: string;
}

export interface SinsQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
  category?: string;
  rank?: SinRank;
  q?: string;
  sort?: 'name' | 'quoteCount';
  includeEmpty?: 'true' | 'false';
}

export type QuoteKind = 'verse' | 'hadith' | 'athar';

export interface SinQuotesQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
  type?: QuoteType[];
  kind?: QuoteKind;
  /** Theme key from meta.themes; filters the page to that theme. */
  theme?: string;
  grades?: HadithGrade[];
  includeWeak?: boolean;
  minScore?: number;
}

export interface GoodDeedsQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
  category?: string;
  q?: string;
  oppositeSinSlug?: string;
  sort?: 'name' | 'quoteCount';
  includeEmpty?: 'true' | 'false';
}

export interface GoodDeedQuotesQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
  type?: QuoteType[];
  kind?: QuoteKind;
  /** Theme key from meta.themes; filters the page to that theme. */
  theme?: string;
  grades?: HadithGrade[];
  includeWeak?: boolean;
  minScore?: number;
}

export interface QuotesQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
  q?: string;
  type?: QuoteType[];
  origin?: QuoteOrigin;
  grades?: HadithGrade[];
  sourceId?: string;
  tag?: string[];
  sinSlug?: string;
  goodDeedSlug?: string;
  surahNumber?: number;
  ayahNumber?: number;
  hasTranslation?: string;
  sort?: 'relevance' | 'newest' | 'oldest';
}

export interface QuoteDetailDto extends QuoteDto {
  relatedSins: Array<Pick<SinDto, 'id' | 'slug' | 'name' | 'nameAr'>>;
  relatedGoodDeeds: Array<Pick<GoodDeedDto, 'id' | 'slug' | 'name' | 'nameAr'>>;
  allTranslations?: Array<{ languageCode: string; text: string }>;
}

export interface GoodDeedQuotesResponse {
  goodDeed: Pick<
    GoodDeedDto,
    | 'id'
    | 'slug'
    | 'name'
    | 'nameAr'
    | 'reward'
    | 'rewardAr'
    | 'description'
    | 'descriptionAr'
  >;
  items: TopicText[];
  companion?: { items: TopicText[] };
  derived?: TopicGroup[];
}

export interface GoodDeedQuotesMeta extends PageMeta {
  ordering?: string;
  countsByType?: Partial<Record<QuoteType, number>>;
  countsByKind?: CountsByKind;
  appliedGrades?: HadithGrade[];
  themes?: TopicThemeCount[];
  theme?: string | null;
}

export interface SurahDto {
  surahNumber: number;
  surahName: string | null;
  surahNameAr: string | null;
  ayahCount: number;
}

export interface HadithCollectionDto {
  id: string;
  name: string;
  nameAr: string | null;
  type: SourceType;
}

export interface TagsQuery {
  category?: TagCategory;
  page?: number;
  limit?: number;
  q?: string;
}

export interface SourcesQuery {
  type?: SourceType;
  page?: number;
  limit?: number;
  lang?: LocaleCode;
}

export interface SurahAyahsQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
}

export interface QuoteDetailQuery {
  lang?: LocaleCode;
  includeAllTranslations?: boolean;
}

/** «مجموعات التذكير» (redesign §4.6): a published set with its texts (`GET /v1/reminder-sets`). */
export interface ReminderSetDto {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  sortOrder: number;
  published: boolean;
  itemCount: number;
  items: QuoteDto[];
}

/** A set as the curation desk sees it: stored ids in order (`GET /v1/admin/reminder-sets`). */
export interface AdminReminderSetDto extends Omit<ReminderSetDto, 'items'> {
  quoteIds: string[];
  /** Only on the single-set read: the texts that pass the reader gate today. */
  items?: QuoteDto[];
}

// ── «مراجعة التنبيهات» (owner, 2026-12-21): /v1/admin/notification-texts ─────

/** The words of one text as stored: only the fields its kind allows; `quote` is a library excerpt for `{quote}`. */
export interface NotificationWordsDto {
  titleAr?: string;
  bodyAr?: string;
  titleEn?: string;
  bodyEn?: string;
  quote?: { id: string; excerpt: string };
}

export interface AdminNotificationTextDto {
  id: string;
  /** Served to everyone; null until first approved. */
  live: NotificationWordsDto | null;
  /** Waits for approval; never served. */
  draft: NotificationWordsDto | null;
  /** `{quote}` written out, or null when the quote is gone or no longer holds the excerpt. */
  liveQuote: string | null;
  draftQuote: string | null;
  approvedAt: string | null;
  updatedAt: string;
}

export interface AdminNotificationKindDto {
  kind: NotificationKind;
  enabled: boolean;
  rule: NotificationTextRule;
  /** The senders' built-in words as templates (`{prayer}`…). */
  defaults: Record<'ar' | 'en', Record<NotificationTextField, string>>;
  texts: AdminNotificationTextDto[];
}

export interface NotificationExcerptSuggestionDto {
  kind: NotificationKind;
  quote: { id: string; excerpt: string };
  rendered: string;
}

export interface AdminNotificationOverviewDto {
  kinds: AdminNotificationKindDto[];
  suggestions: NotificationExcerptSuggestionDto[];
}

// ── Global search (GET /v1/search, backend src/modules/search) ───────────────

export type { SearchCounts, SearchGroup, SearchTopicRoute, SearchType } from '@thekra/practice-core';

export interface SearchSnippet {
  text: string;
  /** UTF-16 [start, end) ranges of `text` to mark. */
  highlights: Array<[number, number]>;
  clippedStart: boolean;
  clippedEnd: boolean;
}

export interface SearchTextHit {
  id: string;
  type: QuoteType;
  isAthar: boolean;
  grade: HadithGrade | null;
  sourceNameAr: string | null;
  sourceName: string;
  quran: { surahNumber: number | null; surahNameAr: string | null; surahName: string | null; ayahNumber: number | null } | null;
  reference: string | null;
  atharSpeakerAr: string | null;
  snippet: SearchSnippet;
}

export interface SearchTopicHit {
  kind: 'sin' | 'good-deed' | 'branch' | 'theme';
  id: string;
  titleAr: string;
  titleEn: string | null;
  contextAr: string | null;
  contextEn: string | null;
  quoteCount: number | null;
  route: SearchTopicRoute;
}

export interface SearchResponse {
  texts: SearchTextHit[];
  goodDeeds: SearchTopicHit[];
  sins: SearchTopicHit[];
  topics: SearchTopicHit[];
}

export interface SearchMeta {
  query: string;
  type: SearchType;
  /** Every chip's count; only on a first page. */
  counts: SearchCounts | null;
  /** False for a one-letter query: texts are not searched. */
  textsSearched: boolean;
  nextCursor: string | null;
}

/** One row of the global search list (headings, hits, «عرض الكل»). */
export type SearchListRow = SearchRow<SearchTextHit, SearchTopicHit>;
