import { buildSearchRows, snippetRuns, topicHref } from '../lib/search-results';
import type { SearchMeta, SearchResponse, SearchTextHit, SearchTopicHit } from '../lib/types/api';

const topic = (kind: SearchTopicHit['kind'], slug: string, theme: string | null = null): SearchTopicHit => ({
  kind,
  id: `${kind}:${theme ?? slug}`,
  titleAr: slug,
  titleEn: null,
  contextAr: null,
  contextEn: null,
  quoteCount: null,
  route: { section: kind === 'sin' ? 'sins' : kind === 'branch' ? 'branches' : 'good-deeds', slug, theme },
});

const text = (id: string): SearchTextHit => ({
  id,
  type: 'HADITH',
  isAthar: false,
  grade: 'SAHIH',
  sourceNameAr: null,
  sourceName: 'Book',
  quran: null,
  reference: null,
  atharSpeakerAr: null,
  snippet: { text: id, highlights: [], clippedStart: false, clippedEnd: false },
});

function page(data: Partial<SearchResponse>, meta: Partial<SearchMeta> = {}) {
  return {
    data: { texts: [], goodDeeds: [], sins: [], topics: [], ...data },
    meta: { query: 'q', type: 'all' as const, counts: null, textsSearched: true, nextCursor: null, ...meta },
  };
}

describe('global search rows', () => {
  it('lists topic groups with «عرض الكل» when there are more, then the texts of every page', () => {
    const first = page(
      { sins: [topic('sin', 'ghibah')], goodDeeds: [topic('good-deed', 'sadaqah')], texts: [text('t1')] },
      { counts: { texts: 2, goodDeeds: 1, sins: 4, topics: 0 } },
    );
    const rows = buildSearchRows([first, page({ texts: [text('t2'), text('t1')] })], 'all');
    expect(rows.map((row) => row.key)).toEqual([
      'heading:goodDeeds',
      'good-deed:sadaqah',
      'heading:sins',
      'sin:ghibah',
      'more:sins',
      'heading:texts',
      'text:t1',
      'text:t2',
    ]);
  });

  it('lists one chip alone', () => {
    const first = page({ sins: [topic('sin', 'ghibah')], texts: [] }, { counts: { texts: 0, goodDeeds: 0, sins: 1, topics: 0 } });
    expect(buildSearchRows([first], 'sins').map((row) => row.kind)).toEqual(['topic']);
    expect(buildSearchRows([first], 'texts')).toEqual([]);
    expect(buildSearchRows([], 'all')).toEqual([]);
  });

  it('opens a topic on its page, and a theme on its chip', () => {
    expect(topicHref(topic('sin', 'ghibah'))).toBe('/sins/ghibah');
    expect(topicHref(topic('good-deed', 'salah', 'salah-khushu'))).toBe('/good-deeds/salah?theme=salah-khushu');
    expect(topicHref(topic('branch', '12'))).toBe('/branches/12');
  });

  it('splits a snippet into plain and marked runs, skipping bad ranges', () => {
    expect(snippetRuns('abcdef', [[1, 3], [2, 4], [4, 9], [5, 6]])).toEqual([
      { start: 0, text: 'a', marked: false },
      { start: 1, text: 'bc', marked: true },
      { start: 3, text: 'de', marked: false },
      { start: 5, text: 'f', marked: true },
    ]);
    expect(snippetRuns('abc', [])).toEqual([{ start: 0, text: 'abc', marked: false }]);
  });
});
