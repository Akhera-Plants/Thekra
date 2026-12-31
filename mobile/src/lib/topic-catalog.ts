/**
 * The sins and good-deeds lists, categorized (owner, 2026-11-01): the website's topic domains as chips with their
 * counts, one quick filter the data supports («الكبائر» for sins, «عادات مقترحة» for good deeds: the deeds a catalog
 * habit maps to), and the search (folded Arabic, as on the website). With no chip and no search the list reads in
 * domain groups, each under its heading, in the website's order (domain, then the taxonomy order). Pure.
 */

import { foldArabic, TOPIC_DOMAIN_KEYS } from '@/lib/topics';
import { SinRank } from '@/lib/types/enums';

export type TopicDomainKey = (typeof TOPIC_DOMAIN_KEYS)[number];

export interface CatalogEntry {
  slug: string;
  name: string;
  nameAr: string;
  domainKey?: string | null;
  taxonomyOrder?: number | null;
  rank?: SinRank | null;
  isContemporary?: boolean;
  quoteCount: number;
  /** Other names the search also matches (a paired page's shared title). */
  aliases?: readonly string[];
}

/** `all`, the quick filter (`kabira` / `habits`), or one domain. */
export type CatalogFilter = 'all' | 'kabira' | 'habits' | TopicDomainKey;

export interface CatalogChip {
  key: CatalogFilter;
  count: number;
}

export interface CatalogSection<T> {
  /** The domain of a group; null for the one list of a chip or a search. */
  domain: TopicDomainKey | null;
  data: T[];
}

const DOMAIN_ORDER = new Map<string, number>(TOPIC_DOMAIN_KEYS.map((key, index) => [key, index]));

function domainOf(entry: CatalogEntry): TopicDomainKey | null {
  return DOMAIN_ORDER.has(entry.domainKey ?? '') ? (entry.domainKey as TopicDomainKey) : null;
}

/** The website's order: by domain (unknown last), then the taxonomy order, then the most texts. */
export function sortCatalog<T extends CatalogEntry>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => {
    const da = DOMAIN_ORDER.get(a.domainKey ?? '') ?? 99;
    const db = DOMAIN_ORDER.get(b.domainKey ?? '') ?? 99;
    if (da !== db) return da - db;
    const oa = a.taxonomyOrder ?? Number.MAX_SAFE_INTEGER;
    const ob = b.taxonomyOrder ?? Number.MAX_SAFE_INTEGER;
    if (oa !== ob) return oa - ob;
    return b.quoteCount - a.quoteCount;
  });
}

export interface CatalogOptions {
  /** Offer «الكبائر» (sins). */
  kabira?: boolean;
  /** Offer «عادات مقترحة»: the deed slugs a catalog habit maps to (good deeds). */
  habitDeeds?: ReadonlySet<string>;
}

function matchesFilter(entry: CatalogEntry, filter: CatalogFilter, options: CatalogOptions): boolean {
  if (filter === 'all') return true;
  if (filter === 'kabira') return entry.rank === SinRank.KABIRA;
  if (filter === 'habits') return options.habitDeeds?.has(entry.slug) ?? false;
  return entry.domainKey === filter;
}

/**
 * The chips: «الكل», the quick filter when it has entries, then each domain that has entries. With a search text the
 * counts are of the entries it finds (a chip it empties shows 0), so the numbers follow what the list shows.
 */
export function catalogChips(entries: readonly CatalogEntry[], options: CatalogOptions = {}, query = ''): CatalogChip[] {
  const found = foldArabic(query) ? entries.filter((e) => matchesQuery(e, query)) : entries;
  const chips: CatalogChip[] = [{ key: 'all', count: found.length }];
  const quick: CatalogFilter | null = options.kabira ? 'kabira' : options.habitDeeds ? 'habits' : null;
  if (quick && entries.some((e) => matchesFilter(e, quick, options))) {
    chips.push({ key: quick, count: found.filter((e) => matchesFilter(e, quick, options)).length });
  }
  for (const key of TOPIC_DOMAIN_KEYS) {
    if (entries.some((e) => e.domainKey === key)) chips.push({ key, count: found.filter((e) => e.domainKey === key).length });
  }
  return chips;
}

/** Whether the search text finds the entry (names and aliases, folded). */
export function matchesQuery(entry: CatalogEntry, query: string): boolean {
  const needle = foldArabic(query);
  if (!needle) return true;
  return [entry.nameAr, entry.name, ...(entry.aliases ?? [])].some((name) => foldArabic(name ?? '').includes(needle));
}

/**
 * The list to show: with no chip and no search, one section per domain (entries without a known domain last, under
 * no heading); otherwise one plain section in the website's order.
 */
export function catalogSections<T extends CatalogEntry>(
  entries: readonly T[],
  filter: CatalogFilter,
  query: string,
  options: CatalogOptions = {},
): CatalogSection<T>[] {
  const shown = sortCatalog(entries.filter((e) => matchesFilter(e, filter, options) && matchesQuery(e, query)));
  if (shown.length === 0) return [];
  if (filter !== 'all' || foldArabic(query) !== '') return [{ domain: null, data: shown }];
  const sections: CatalogSection<T>[] = [];
  for (const entry of shown) {
    const domain = domainOf(entry);
    const last = sections[sections.length - 1];
    if (last && last.domain === domain) last.data.push(entry);
    else sections.push({ domain, data: [entry] });
  }
  return sections;
}

/** The website's `.topic-list`: columns of at least 20rem, 42px apart, as many as the width holds (tester, landscape). */
export const CATALOG_COLUMN_MIN = 320;
export const CATALOG_COLUMN_GAP = 42;
const CATALOG_MAX_COLUMNS = 3;

/** How many columns the list takes in this content width: one on a phone held upright, two or three when wider. */
export function catalogColumns(contentWidth: number): number {
  const fit = Math.floor((contentWidth + CATALOG_COLUMN_GAP) / (CATALOG_COLUMN_MIN + CATALOG_COLUMN_GAP));
  return Math.min(CATALOG_MAX_COLUMNS, Math.max(1, fit));
}

/** Each section's entries cut into rows of `columns` (the last row may be shorter), for a list laid out as a grid. */
export function catalogRows<T>(sections: readonly CatalogSection<T>[], columns: number): CatalogSection<T[]>[] {
  return sections.map((section) => {
    const rows: T[][] = [];
    for (let i = 0; i < section.data.length; i += columns) rows.push(section.data.slice(i, i + columns));
    return { domain: section.domain, data: rows };
  });
}
