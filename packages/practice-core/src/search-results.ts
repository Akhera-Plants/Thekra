/**
 * The global search list for the website (GlobalSearch.tsx) and the app (app/search.tsx): the pages of
 * `GET /v1/search` turned into one flat list of rows, where a topic hit opens, and a snippet's marked runs.
 * The hit shapes stay in each client's API types; this only needs their ids, the counts and a topic's route.
 */

/** The search filter chips. */
export type SearchType = 'all' | 'texts' | 'good-deeds' | 'sins' | 'topics';

export type SearchGroup = 'goodDeeds' | 'sins' | 'topics' | 'texts';

export interface SearchCounts {
  texts: number;
  goodDeeds: number;
  sins: number;
  topics: number;
}

/** Where a topic hit opens: `/sins/:slug`, `/good-deeds/:slug` or `/branches/:number`, on a theme chip if any. */
export interface SearchTopicRoute {
  section: 'sins' | 'good-deeds' | 'branches';
  slug: string;
  theme: string | null;
}

interface IHasId {
  id: string;
}

/** One page of `GET /v1/search`, as much of it as the rows need. */
export interface SearchResultPage<TText extends IHasId, TTopic extends IHasId> {
  data: { texts: TText[]; goodDeeds: TTopic[]; sins: TTopic[]; topics: TTopic[] };
  meta: { counts: SearchCounts | null };
}

export type SearchRow<TText, TTopic> =
  | { key: string; kind: 'heading'; group: SearchGroup; count: number }
  | { key: string; kind: 'topic'; hit: TTopic }
  | { key: string; kind: 'text'; hit: TText }
  /** «عرض الكل»: opens the group's chip. */
  | { key: string; kind: 'more'; group: Exclude<SearchGroup, 'texts'>; type: SearchType; count: number };

/** The chip that lists a whole group. */
export const SEARCH_GROUP_TYPE: Record<SearchGroup, SearchType> = {
  goodDeeds: 'good-deeds',
  sins: 'sins',
  topics: 'topics',
  texts: 'texts',
};

const TOPIC_GROUPS = ['goodDeeds', 'sins', 'topics'] as const;

/** The texts of every page, once each (a page boundary never repeats one, but a refetch may shift it). */
function allTexts<TText extends IHasId>(pages: ReadonlyArray<SearchResultPage<TText, IHasId>>): TText[] {
  const seen = new Set<string>();
  const texts: TText[] = [];
  for (const page of pages) {
    for (const hit of page.data.texts) {
      if (seen.has(hit.id)) continue;
      seen.add(hit.id);
      texts.push(hit);
    }
  }
  return texts;
}

/** The rows of the open chip: on «الكل», each topic group (with «عرض الكل» when it has more) and then the texts. */
export function buildSearchRows<TText extends IHasId, TTopic extends IHasId>(
  pages: ReadonlyArray<SearchResultPage<TText, TTopic>>,
  type: SearchType,
): Array<SearchRow<TText, TTopic>> {
  type Row = SearchRow<TText, TTopic>;
  const textRow = (hit: TText): Row => ({ key: `text:${hit.id}`, kind: 'text', hit });
  const topicRow = (hit: TTopic): Row => ({ key: hit.id, kind: 'topic', hit });
  const first = pages[0];
  if (!first) return [];
  const counts: SearchCounts = first.meta.counts ?? { texts: 0, goodDeeds: 0, sins: 0, topics: 0 };
  if (type === 'texts') return allTexts(pages).map(textRow);
  if (type !== 'all') {
    const group = TOPIC_GROUPS.find((key) => SEARCH_GROUP_TYPE[key] === type)!;
    return first.data[group].map(topicRow);
  }
  const rows: Row[] = [];
  for (const group of TOPIC_GROUPS) {
    const hits = first.data[group];
    if (hits.length === 0) continue;
    rows.push({ key: `heading:${group}`, kind: 'heading', group, count: counts[group] });
    rows.push(...hits.map(topicRow));
    if (counts[group] > hits.length) {
      rows.push({ key: `more:${group}`, kind: 'more', group, type: SEARCH_GROUP_TYPE[group], count: counts[group] });
    }
  }
  const texts = allTexts(pages);
  if (texts.length > 0) {
    rows.push({ key: 'heading:texts', kind: 'heading', group: 'texts', count: counts.texts });
    rows.push(...texts.map(textRow));
  }
  return rows;
}

/** The path of a topic hit (the same on the website and in the app): its page, opened on its theme when it is one. */
export function searchTopicHref(route: SearchTopicRoute): string {
  const path = `/${route.section}/${encodeURIComponent(route.slug)}`;
  return route.theme ? `${path}?theme=${encodeURIComponent(route.theme)}` : path;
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
