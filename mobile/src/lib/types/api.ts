/**
 * Hand-written mirrors of the backend DTOs.
 * Contract: docs/plan/backend-plan.md §3.1 (shared response shapes).
 * Format-identical to frontend/src/lib/types/api.ts for convention parity.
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
import type { SearchCounts, SearchRow, SearchTopicRoute, SearchType } from '@thekra/practice-core';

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

export interface ApiValidationDetail {
  field: string;
  constraint: string;
  message: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: ApiValidationDetail[] | Record<string, unknown> | null;
  path?: string;
  method?: string;
  requestId?: string;
  timestamp?: string;
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: ApiValidationDetail[] | null;
  /** `error.details` exactly as the API sent it (e.g. the current store on a 409 PRACTICE_VERSION_CONFLICT). */
  readonly rawDetails: unknown;
  readonly requestId?: string;

  constructor(args: {
    code: string;
    message: string;
    status: number;
    details?: ApiValidationDetail[] | null;
    rawDetails?: unknown;
    requestId?: string;
  }) {
    super(args.message);
    this.name = 'ApiError';
    this.code = args.code;
    this.status = args.status;
    this.details = args.details ?? null;
    this.rawDetails = args.rawDetails ?? null;
    this.requestId = args.requestId;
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
    /** Graded by a tahqiq edition (not al-Bukhari or Muslim): the site's «ليس من الصحيحين» line. */
    outsideSahihayn?: boolean;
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
  };
  source: QuoteSourceDto;
  tags: QuoteTagDto[];
  /** A saying of a Companion/Successor: always labelled «أثر، وليس حديثًا», never shown as hadith. */
  isAthar?: boolean;
  atharSpeakerAr?: string | null;
  /** SAID → «— speaker». NARRATED → «رواه speaker». */
  atharAttributionKind?: 'SAID' | 'NARRATED' | null;
  external: { apiProvider: string | null; externalId: string | null } | null;
  /** A hadith only: the verse wordings it quotes, as exact slices of `textAr` (drawn between ﴿ ﴾). */
  quotedVerses?: string[];
  isFavorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteDetailDto extends QuoteDto {
  relatedSins: Array<Pick<SinDto, 'id' | 'slug' | 'name' | 'nameAr'>>;
  relatedGoodDeeds: Array<Pick<GoodDeedDto, 'id' | 'slug' | 'name' | 'nameAr'>>;
  allTranslations?: Array<{ languageCode: string; text: string }>;
}

/** «الميزان» (redesign §4.5): the texts that open a topic page; `top` = the topic's top-ranked text (no curated ids). */
export interface MizanDto {
  source: 'curated' | 'top';
  items: QuoteDto[];
}

/** GET /v1/names-of-allah: one Name of Allah (names-of-allah.yaml order). */
export interface NameOfAllahDto {
  number: number;
  slug: string;
  nameAr: string;
  /** `surah:ayah` of the verse that contains the name. */
  ref: string;
}

export interface NameLinkDto {
  kind: 'deed' | 'sin' | 'action';
  slug: string;
  nameAr: string;
  name: string;
}

/** GET /v1/names-of-allah/:slug */
export interface NameOfAllahDetailDto extends NameOfAllahDto {
  meaningAr: string;
  meaningEn: string;
  /** `pending-sheikh` while meanings and links are under review. */
  review: string;
  /** The verse that contains the name (from the database); null when it is not published. */
  verse: QuoteDto | null;
  links: NameLinkDto[];
  otherVerses: QuoteDto[];
  prev: NameOfAllahDto | null;
  next: NameOfAllahDto | null;
}

/** A branch of faith a sin or good deed belongs to (detail endpoints). */
export interface TopicBranchDto {
  number: number;
  titleAr: string;
  title?: string | null;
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
  /** Order inside the domain (the website's catalogue order). */
  taxonomyOrder?: number | null;
  isContemporary?: boolean;
  pair?: TopicPairDto | null;
  quoteCount: number;
  createdAt: string;
  updatedAt: string;
  /** Detail only: the branches of faith of this sin. */
  branches?: TopicBranchDto[];
  /** Detail only: «الميزان». Optional until every API deploy sends it. */
  mizan?: MizanDto | null;
}

/** A paired sin/deed is one page (PROJECT_GUIDE §3.10): the two slugs and the page's shared title. */
export interface TopicPairDto {
  avoid: string;
  do: string;
  titleAr: string;
  titleEn: string;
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
  /** Order inside the domain (the website's catalogue order). */
  taxonomyOrder?: number | null;
  isContemporary?: boolean;
  pair?: TopicPairDto | null;
  quoteCount: number;
  createdAt: string;
  updatedAt: string;
  /** Detail only: the branches of faith of this deed. */
  branches?: TopicBranchDto[];
  /** Detail only: «الميزان». Optional until every API deploy sends it. */
  mizan?: MizanDto | null;
}

export interface QuoteLinkDto {
  id: string;
  relevanceScore: number | null;
  note: string | null;
}

export interface TopicText {
  link: QuoteLinkDto;
  quote: QuoteDto;
}

/** A contemporary topic's texts drawn from another sin (AVOID) or good deed (DO), page by page like `items`. */
export interface TopicGroup {
  slug: string;
  name?: string | null;
  nameAr: string;
  side: 'AVOID' | 'DO';
  items: TopicText[];
}

export interface SinQuotesResponse {
  sin: Pick<SinDto, 'id' | 'slug' | 'name' | 'nameAr' | 'rank' | 'description' | 'descriptionAr' | 'isContemporary'>;
  items: TopicText[];
  /** The paired deed's texts (or «الترك لله» for an unpaired sin). Absent in a theme or shuffle response. */
  companion?: { items: TopicText[] };
  derived?: TopicGroup[];
  alternatives: GoodDeedSummaryDto[];
}

/** One theme chip of a topic page (`meta.themes`, topic-themes.yaml), as the website reads it. */
export interface TopicThemeCount {
  key: string;
  ar: string;
  en: string;
  count: number;
}

export interface SinQuotesMeta extends PageMeta {
  ordering?: string;
  countsByType?: Partial<Record<QuoteType, number>>;
  appliedGrades?: HadithGrade[];
  /** The page's theme chips with counts (whole page, whatever the filter); the website's chips. */
  themes?: TopicThemeCount[];
  /** The applied `theme=` key, or null. */
  theme?: string | null;
}

export interface GoodDeedQuotesResponse {
  goodDeed: Pick<
    GoodDeedDto,
    'id' | 'slug' | 'name' | 'nameAr' | 'reward' | 'rewardAr' | 'description' | 'descriptionAr' | 'isContemporary'
  >;
  items: TopicText[];
  /** The opposite sin's warning texts. Absent in a theme or shuffle response. */
  companion?: { items: TopicText[] };
  derived?: TopicGroup[];
}

export interface GoodDeedQuotesMeta extends PageMeta {
  ordering?: string;
  countsByType?: Partial<Record<QuoteType, number>>;
  appliedGrades?: HadithGrade[];
  /** The page's theme chips with counts (whole page, whatever the filter); the website's chips. */
  themes?: TopicThemeCount[];
  /** The applied `theme=` key, or null. */
  theme?: string | null;
}

/** One of the 77 شعب الإيمان (`GET /v1/branches`). English title and summary are often missing (no machine translation). */
export interface ImanBranchDto {
  id: string;
  number: number;
  titleAr: string;
  title: string | null;
  summaryAr: string | null;
  summary: string | null;
  quoteCount: number;
  source: { id: string; name: string; nameAr: string | null } | null;
  sourceReference: string | null;
}

export type ImanBranchNeighbourDto = Pick<ImanBranchDto, 'number' | 'titleAr' | 'title'>;

/** `GET /v1/branches/:number`: the branch with the book's own words on it (BRANCH_SHARH) and its neighbours. */
export interface ImanBranchDetailDto extends ImanBranchDto {
  explanations: Array<{
    id: string;
    kind: string;
    languageCode: string;
    text: string;
    reference: string | null;
  }>;
  goodDeeds: Array<{ slug: string; name: string; nameAr: string }>;
  sins: Array<{ slug: string; name: string; nameAr: string; rank: SinRank | null }>;
  prev: ImanBranchNeighbourDto | null;
  next: ImanBranchNeighbourDto | null;
  /** «الميزان». Optional until every API deploy sends it. */
  mizan?: MizanDto | null;
}

export interface BranchQuotesResponse {
  branch: Pick<ImanBranchDto, 'number' | 'titleAr' | 'title' | 'summaryAr'>;
  items: TopicText[];
}

export interface BranchQuotesMeta extends PageMeta {
  ordering?: string;
  countsByType?: Partial<Record<QuoteType, number>>;
  appliedGrades?: HadithGrade[];
}

/** A row of `GET /v1/sources`: the home «تذكير تعرف مصدره» strip reads the names and the published count. */
export interface SourceListDto extends QuoteSourceDto {
  publishedQuoteCount: number;
}

// ── Query parameter types ─────────────────────────────────────────────────────

export interface SinsQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
  category?: string;
  rank?: SinRank;
  q?: string;
  sort?: 'name' | 'quoteCount';
}

export interface SinQuotesQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
  type?: QuoteType[];
  /** A theme chip's key (`meta.themes[].key`): only that theme's texts, one list. */
  theme?: string;
  grades?: HadithGrade[];
  includeWeak?: boolean;
  minScore?: number;
  shuffle?: boolean;
  seed?: string;
}

export interface GoodDeedsQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
  category?: string;
  q?: string;
  oppositeSinSlug?: string;
  sort?: 'name' | 'quoteCount';
}

export interface GoodDeedQuotesQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
  type?: QuoteType[];
  /** A theme chip's key (`meta.themes[].key`): only that theme's texts, one list. */
  theme?: string;
  grades?: HadithGrade[];
  includeWeak?: boolean;
  minScore?: number;
  shuffle?: boolean;
  seed?: string;
}

export interface BranchesQuery {
  page?: number;
  limit?: number;
  lang?: LocaleCode;
  q?: string;
  sort?: 'number' | 'quoteCount';
}

/** The branch quotes endpoint reads the sin quotes query (backend `SinQuotesQueryDto`). */
export type BranchQuotesQuery = SinQuotesQuery;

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

export interface TagsQuery {
  category?: TagCategory;
  page?: number;
  limit?: number;
  q?: string;
}

export interface SurahDto {
  number: number;
  name: string;
  nameAr: string;
  nameTransliteration: string | null;
  ayahCount: number;
}

export interface HadithCollectionDto {
  id: string;
  name: string;
  nameAr: string | null;
  type: SourceType;
}

// ── Auth types ────────────────────────────────────────────────────────────────

export interface UserDto {
  id: string;
  email: string;
  role: 'USER' | 'ADMIN';
  createdAt: string;
}

/** `GET /auth/security`: the address, and the devices signed in to the account. */
export interface AccountSecurityDto {
  emailEnabled: boolean;
  email: string;
  emailVerified: boolean;
  /** An address asked for and not confirmed yet. */
  pendingEmail: string | null;
  sessions: { lastUsedAt: string; current: boolean }[];
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface RegisterDto {
  email: string;
  password: string;
  /** Required (owner, 2026-11-01): every account has a name. */
  displayName: string;
}

/**
 * NOTE (Phase 7 mobile): The backend `/v1/auth/login` currently sets the refresh
 * token only as an httpOnly cookie (designed for the web client). The mobile client
 * needs the refresh token in the response body. An additive backend change is
 * required: also return `refreshToken` in `data` for non-browser clients.
 * Until that lands, the refresh flow below stores whatever token the API returns.
 */
export interface AuthTokensDto {
  accessToken: string;
  /** Returned in response body for mobile clients (requires backend additive change). */
  refreshToken?: string;
  user: UserDto;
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
