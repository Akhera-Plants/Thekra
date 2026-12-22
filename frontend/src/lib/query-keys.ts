import type {
  GoodDeedQuotesQuery,
  GoodDeedsQuery,
  QuotesQuery,
  SinQuotesQuery,
  SinsQuery,
  SourcesQuery,
  SurahAyahsQuery,
  TagsQuery,
} from '@/lib/types/api';
import type { OccasionsQuery } from '@/lib/types/practice';
import type {
  AdminQuotesQuery,
  SinQuotesAdminQuery,
  GoodDeedQuotesAdminQuery,
  SyncLogsQuery,
} from '@/lib/types/admin';

export const queryKeys = {
  sins: {
    all: ['sins'] as const,
    list: (p: SinsQuery) => ['sins', 'list', p] as const,
    detail: (slug: string) => ['sins', 'detail', slug] as const,
    quotes: (slug: string, p: SinQuotesQuery) =>
      ['sins', slug, 'quotes', p] as const,
  },
  goodDeeds: {
    all: ['good-deeds'] as const,
    list: (p: GoodDeedsQuery) => ['good-deeds', 'list', p] as const,
    detail: (slug: string) => ['good-deeds', 'detail', slug] as const,
    quotes: (slug: string, p: GoodDeedQuotesQuery) =>
      ['good-deeds', slug, 'quotes', p] as const,
  },
  quotes: {
    detail: (id: string) => ['quotes', id] as const,
    list: (p: QuotesQuery) => ['quotes', 'list', p] as const,
    /** Every `topics` entry, for sign-out. */
    allTopics: ['quotes', 'topics'] as const,
    /** The topics of a set of texts (sorted ids, so one set is one entry). */
    topics: (ids: readonly string[]) => ['quotes', 'topics', ids] as const,
  },
  favorites: {
    all: ['favorites'] as const,
    quoteIds: ['favorites', 'quote-ids'] as const,
  },
  surahs: {
    all: ['surahs'] as const,
    ayahs: (number: number, p?: SurahAyahsQuery) =>
      ['surahs', number, 'ayahs', p] as const,
    /** One verse by surah and ayah (e.g. the lines under «حصيلتي»). */
    ayah: (surah: number, ayah: number, lang: string) => ['surahs', surah, 'ayah', ayah, lang] as const,
  },
  branches: {
    /** One branch of faith (title) for «شعبة الأسبوع». */
    detail: (number: number, lang: string) => ['branches', 'detail', number, lang] as const,
  },
  hadithCollections: {
    all: ['hadith-collections'] as const,
  },
  /** Global search: one infinite list per query, chip and language. */
  search: (q: string, type: string, lang: string) => ['search', q, type, lang] as const,
  tags: {
    all: ['tags'] as const,
    list: (p: TagsQuery) => ['tags', 'list', p] as const,
    detail: (slug: string) => ['tags', 'detail', slug] as const,
  },
  sources: {
    all: ['sources'] as const,
    list: (p: SourcesQuery) => ['sources', 'list', p] as const,
  },
  practice: {
    catalog: ['practice', 'catalog'] as const,
    /** «منهجية الزلّات»: the numbers in force (owner-tunable on the server). */
    method: ['practice', 'method'] as const,
    /** Ids joined in a stable order by the caller, so one set is one cache entry. */
    evidence: (ids: string) => ['practice', 'evidence', ids] as const,
    occasions: (p: OccasionsQuery) => ['calendar', 'occasions', p] as const,
    /** Per account, so a sign-in as someone else never reads the previous account's vault from the cache. */
    vault: (userId: string) => ['me', 'sin-vault', userId] as const,
    /** «صحبة» access (per account): whether it is on and whether I am in a circle. */
    circleAccess: (userId: string) => ['circles', 'access', userId] as const,
  },
  /** Web push: the public config, and this browser's permission and subscription (not server data). */
  push: {
    config: ['push', 'config'] as const,
    browser: ['push', 'browser'] as const,
  },
  session: ['session'] as const,
  /** Whether links by e-mail are available (the same for everyone). */
  authConfig: ['auth', 'config'] as const,
  accountSecurity: (userId: string) => ['me', 'security', userId] as const,
  // ── Admin (Phase 6) ───────────────────────────────────────────────────────
  adminQuotes: {
    all: ['admin', 'quotes'] as const,
    list: (p: AdminQuotesQuery) => ['admin', 'quotes', 'list', p] as const,
    detail: (id: string) => ['admin', 'quotes', id] as const,
  },
  adminSins: {
    all: ['admin', 'sins'] as const,
  },
  adminGoodDeeds: {
    all: ['admin', 'good-deeds'] as const,
  },
  adminSources: {
    all: ['admin', 'sources'] as const,
  },
  adminTags: {
    all: ['admin', 'tags'] as const,
  },
  adminNotificationTexts: ['admin', 'notification-texts'] as const,
  adminReminderSets: {
    all: ['admin', 'reminder-sets'] as const,
    detail: (id: string) => ['admin', 'reminder-sets', id] as const,
  },
  adminSinQuotes: {
    all: ['admin', 'sin-quotes'] as const,
    list: (p: SinQuotesAdminQuery) => ['admin', 'sin-quotes', 'list', p] as const,
  },
  adminGoodDeedQuotes: {
    all: ['admin', 'good-deed-quotes'] as const,
    list: (p: GoodDeedQuotesAdminQuery) => ['admin', 'good-deed-quotes', 'list', p] as const,
  },
  adminSyncLogs: {
    all: ['admin', 'sync-logs'] as const,
    list: (p: SyncLogsQuery) => ['admin', 'sync-logs', 'list', p] as const,
    detail: (id: string) => ['admin', 'sync-logs', id] as const,
  },
  adminStats: ['admin', 'stats'] as const,
  adminPracticeMethod: ['admin', 'practice-method'] as const,
  adminUsers: {
    list: (p: object) => ['admin', 'users', p] as const,
  },
  // Review desk (flags, counts, proposals, publish probe)
  adminReview: {
    all: ['admin', 'review'] as const,
    flags: (p: object) => ['admin', 'review', 'flags', p] as const,
    flag: (id: string) => ['admin', 'review', 'flag', id] as const,
    count: (scope: string, p: object) => ['admin', 'review', 'count', scope, p] as const,
    proposals: (kind: string, p: object) => ['admin', 'review', 'proposals', kind, p] as const,
    publicState: (quoteId: string) => ['admin', 'review', 'public-state', quoteId] as const,
    ledger: ['admin', 'review', 'ledger'] as const,
    circleReports: (p: object) => ['admin', 'review', 'circle-reports', p] as const,
    circleReportsOpen: ['admin', 'review', 'circle-reports', 'open-count'] as const,
    linkConcerns: (p: object) => ['admin', 'review', 'link-concerns', p] as const,
  },
  betaNotes: {
    all: ['beta-notes'] as const,
    mine: (path: string) => ['beta-notes', 'mine', path] as const,
    admin: (p: object) => ['beta-notes', 'admin', p] as const,
  },
} as const;
