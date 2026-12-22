/**
 * Topic helpers after the website's topic pages.
 *
 * `topicMeta`: the small line under a row of the sins / good-deeds catalogue (website `TopicCatalog`): the domain (when
 * the list is not grouped by it), the number of texts, then «كبيرة» and «معاصر».
 *
 * `buildTopicSections`: the reading sections of a topic page, after the website's sin and good-deed pages (frontend
 * `app/[locale]/sins/[slug]/page.tsx`, `useTopicReader`): the topic's own texts, then its companion (the paired
 * deed's virtue on a sin, the opposite sin's warning on a deed), then a contemporary topic's derived groups.
 * Each text shows once: a quote already in an earlier section is left out of a later one. Each section keeps the
 * topic links' notes by quote id (`notes`) for the card's «لماذا هذا الحديث؟».
 * Under a type filter the website reads one list without headings; so does this.
 */

import type { ReadMark } from '@thekra/practice-core';
import type { QuoteDto, TopicGroup, TopicText } from '@/lib/types/api';
import { SinRank } from '@/lib/types/enums';

/** The website's topic domains (`TOPIC_DOMAINS`), in its order; labels under `topicMeta.domains`. */
export const TOPIC_DOMAIN_KEYS = ['iman', 'qalb', 'ibadat', 'lisan', 'usra', 'mujtama', 'mal', 'shahawat', 'dima', 'ilm', 'raqami', 'adab'] as const;

export interface TopicMetaEntry {
  domainKey?: string | null;
  rank?: SinRank | null;
  isContemporary?: boolean;
  quoteCount: number;
}

type Translate = (key: string, options?: { count?: number }) => string;

/**
 * A stored kabira reference without its number when the book's heading already says it: «الكبائر للذهبي، الكبيرة رقم 4
 * — الكبيرة الرابعة في ترك الصلاة» → «الكبائر للذهبي، الكبيرة الرابعة في ترك الصلاة» (round 9 د23). A reference with no
 * heading keeps its number.
 */
export function kabiraReferenceLine(reference: string): string {
  return reference.replace(/الكبيرة رقم \d+ — (?=الكبيرة)/, '');
}

/** `omitDomain`: the row already sits under its domain's heading (the grouped list). */
export function topicMeta(entry: TopicMetaEntry, t: Translate, omitDomain = false): string | undefined {
  const parts: string[] = [];
  if (!omitDomain && (TOPIC_DOMAIN_KEYS as readonly string[]).includes(entry.domainKey ?? '')) {
    parts.push(t(`topicMeta.domains.${entry.domainKey}`));
  }
  // Every row carries its number of texts, so the line reads the same kind on each row of a list (round 9 ت-21);
  // «كبيرة» and «معاصر» follow it.
  if (entry.quoteCount > 0) parts.push(t('topicMeta.texts', { count: entry.quoteCount }));
  if (entry.rank === SinRank.KABIRA) parts.push(t('topicMeta.kabira'));
  if (entry.isContemporary) parts.push(t('topicMeta.contemporary'));
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/**
 * Whether a topic page shows its type tabs (round 9 ت-5). Counts that cover nothing (a contemporary topic's texts come
 * from derived topics) do not prove the page empty, so the tabs stay once its texts load; a chosen type keeps them as
 * the way back to «الكل». A page with no texts at all (an empty branch) shows no empty tabs over its empty message.
 */
export function showsTypeTabs(page: { tabCount: number; countsKnown: boolean; hasTexts: boolean; filtered: boolean }): boolean {
  return page.tabCount > 1 && (page.countsKnown || page.hasTexts || page.filtered);
}

/**
 * Catalogue search folding, the website's `foldArabic` (frontend `lib/search/topic-themes.ts`): tashkeel, tatweel,
 * hamza seats, ta marbuta, alif maqsura and punctuation, so «شعب الايمان» finds «شُعَب الإيمان».
 */
export function foldArabic(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ً-ٰٟـۖ-ۭ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/[()[\]{}«»"'.,،؛;:!?؟\-\u2013\u2014_/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface TopicPageData {
  items: TopicText[];
  companion?: { items: TopicText[] };
  derived?: TopicGroup[];
}

export interface TopicSection {
  key: string;
  /** Null: no heading (one flat list under a filter). */
  title: string | null;
  data: QuoteDto[];
  /** The link note of each text that has one, by quote id. */
  notes: Record<string, string>;
  /** The topic↔text link id of each text, by quote id (the reader's «وجه التذكير», round 6). */
  links: Record<string, string>;
}

export interface TopicSectionOptions {
  /** False under a type filter: one list, no headings, no derived groups. */
  sectioned: boolean;
  ownTitle: string;
  companionTitle: string;
  groupTitle: (group: TopicGroup) => string;
}

export function buildTopicSections(pages: readonly TopicPageData[], options: TopicSectionOptions): TopicSection[] {
  const seen = new Set<string>();
  const notes: Record<string, string> = {};
  const links: Record<string, string> = {};
  const fresh = (rows: readonly TopicText[]) =>
    rows.flatMap((row) => {
      if (seen.has(row.quote.id)) return [];
      seen.add(row.quote.id);
      if (row.link.note) notes[row.quote.id] = row.link.note;
      if (row.link.id) links[row.quote.id] = row.link.id;
      return [row.quote];
    });

  const own: QuoteDto[] = [];
  const companion: QuoteDto[] = [];
  for (const page of pages) {
    own.push(...fresh(page.items));
    companion.push(...fresh(page.companion?.items ?? []));
  }
  if (!options.sectioned) {
    const flat = [...own, ...companion];
    return flat.length > 0 ? [{ key: 'all', title: null, data: flat, notes, links }] : [];
  }

  // Derived groups come page by page like the topic's own texts: one group per topic across the pages.
  const groups = new Map<string, { group: TopicGroup; data: QuoteDto[] }>();
  for (const page of pages) {
    for (const group of page.derived ?? []) {
      const key = `${group.side}:${group.slug}`;
      const entry = groups.get(key) ?? { group, data: [] };
      entry.data.push(...fresh(group.items));
      groups.set(key, entry);
    }
  }

  const sections: TopicSection[] = [
    { key: 'own', title: options.ownTitle, data: own, notes, links },
    { key: 'companion', title: options.companionTitle, data: companion, notes, links },
    ...[...groups.entries()].map(([key, { group, data }]) => ({ key: `derived:${key}`, title: options.groupTitle(group), data, notes, links })),
  ];
  return sections.filter((section) => section.data.length > 0);
}

/** «مقروء» / «غير مقروء» filter of a topic page (round 6, owner chat). */
export type ReadFilter = 'all' | 'unread' | 'read';

/**
 * The sections with only the texts the filter keeps (`read`: ids marked read); a section left empty is dropped. The
 * API's reading order is kept.
 */
export function filterSectionsByRead(sections: readonly TopicSection[], filter: ReadFilter, read: ReadonlySet<string>): TopicSection[] {
  if (filter === 'all') return [...sections];
  const keep = (id: string) => read.has(id.toLowerCase()) === (filter === 'read');
  return sections.map((s) => ({ ...s, data: s.data.filter((q) => keep(q.id)) })).filter((s) => s.data.length > 0);
}

/** «المقروء» (on «الأبواب»): the ids of every text marked read, the latest mark first. */
export function readQuoteIds(reads: readonly ReadMark[] | undefined): string[] {
  return [...(reads ?? [])]
    .filter((m) => m.read)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .map((m) => m.quoteId);
}
