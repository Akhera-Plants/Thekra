/**
 * The global search screen's list (app/search.tsx): the pages of `GET /v1/search` turned into one flat list of rows,
 * and where a topic hit opens.
 */
import type { SearchCounts, SearchMeta, SearchResponse, SearchTextHit, SearchTopicHit, SearchType } from './types/api';

export type SearchGroup = 'goodDeeds' | 'sins' | 'topics' | 'texts';

export type SearchRow =
  | { key: string; kind: 'heading'; group: SearchGroup; count: number }
  | { key: string; kind: 'topic'; hit: SearchTopicHit }
  | { key: string; kind: 'text'; hit: SearchTextHit }
  /** «عرض الكل»: opens the group's chip. */
  | { key: string; kind: 'more'; group: Exclude<SearchGroup, 'texts'>; type: SearchType; count: number };

interface SearchPage {
  data: SearchResponse;
  meta: SearchMeta;
}

/** The chip that lists a whole group. */
export const GROUP_TYPE: Record<SearchGroup, SearchType> = {
  goodDeeds: 'good-deeds',
  sins: 'sins',
  topics: 'topics',
  texts: 'texts',
};

const TOPIC_GROUPS = ['goodDeeds', 'sins', 'topics'] as const;

/** The texts of every page, once each (a page boundary never repeats one, but a refetch may shift it). */
function allTexts(pages: readonly SearchPage[]): SearchTextHit[] {
  const seen = new Set<string>();
  const texts: SearchTextHit[] = [];
  for (const page of pages) {
    for (const hit of page.data.texts) {
      if (seen.has(hit.id)) continue;
      seen.add(hit.id);
      texts.push(hit);
    }
  }
  return texts;
}

const textRow = (hit: SearchTextHit): SearchRow => ({ key: `text:${hit.id}`, kind: 'text', hit });
const topicRow = (hit: SearchTopicHit): SearchRow => ({ key: hit.id, kind: 'topic', hit });

export function buildSearchRows(pages: readonly SearchPage[], type: SearchType): SearchRow[] {
  const first = pages[0];
  if (!first) return [];
  const counts: SearchCounts = first.meta.counts ?? { texts: 0, goodDeeds: 0, sins: 0, topics: 0 };
  if (type === 'texts') return allTexts(pages).map(textRow);
  if (type !== 'all') {
    const group = TOPIC_GROUPS.find((key) => GROUP_TYPE[key] === type)!;
    return first.data[group].map(topicRow);
  }
  const rows: SearchRow[] = [];
  for (const group of TOPIC_GROUPS) {
    const hits = first.data[group];
    if (hits.length === 0) continue;
    rows.push({ key: `heading:${group}`, kind: 'heading', group, count: counts[group] });
    rows.push(...hits.map(topicRow));
    if (counts[group] > hits.length) {
      rows.push({ key: `more:${group}`, kind: 'more', group, type: GROUP_TYPE[group], count: counts[group] });
    }
  }
  const texts = allTexts(pages);
  if (texts.length > 0) {
    rows.push({ key: 'heading:texts', kind: 'heading', group: 'texts', count: counts.texts });
    rows.push(...texts.map(textRow));
  }
  return rows;
}

/** The route of a topic hit: its page, opened on its theme when it is one. */
export function topicHref(hit: SearchTopicHit): string {
  const path = `/${hit.route.section}/${encodeURIComponent(hit.route.slug)}`;
  return hit.route.theme ? `${path}?theme=${encodeURIComponent(hit.route.theme)}` : path;
}

export interface SnippetRun {
  /** Offset in the snippet: unique, so it keys the run. */
  start: number;
  text: string;
  marked: boolean;
}

/** Splits a snippet into plain and marked runs for rendering; ranges out of order or out of bounds are skipped. */
export function snippetRuns(text: string, highlights: ReadonlyArray<readonly [number, number]>): SnippetRun[] {
  const runs: SnippetRun[] = [];
  let at = 0;
  for (const [from, to] of highlights) {
    if (from < at || to > text.length || from >= to) continue;
    if (from > at) runs.push({ start: at, text: text.slice(at, from), marked: false });
    runs.push({ start: from, text: text.slice(from, to), marked: true });
    at = to;
  }
  if (at < text.length) runs.push({ start: at, text: text.slice(at), marked: false });
  return runs;
}
