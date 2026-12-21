import { describe, expect, it } from 'vitest';
import { buildSearchRows, searchTopicHref, snippetRuns, type SearchCounts, type SearchTopicRoute } from '../src/index.js';

interface ITopic {
  id: string;
  route: SearchTopicRoute;
}

const topic = (section: SearchTopicRoute['section'], slug: string, theme: string | null = null): ITopic => ({
  id: `${section}:${theme ?? slug}`,
  route: { section, slug, theme },
});

const text = (id: string) => ({ id });

function page(data: Partial<{ texts: Array<{ id: string }>; goodDeeds: ITopic[]; sins: ITopic[]; topics: ITopic[] }>, counts: SearchCounts | null = null) {
  return { data: { texts: [], goodDeeds: [], sins: [], topics: [], ...data }, meta: { counts } };
}

describe('global search rows', () => {
  it('lists topic groups with «عرض الكل» when there are more, then the texts of every page', () => {
    const first = page(
      { sins: [topic('sins', 'ghibah')], goodDeeds: [topic('good-deeds', 'sadaqah')], texts: [text('t1')] },
      { texts: 2, goodDeeds: 1, sins: 4, topics: 0 },
    );
    const rows = buildSearchRows([first, page({ texts: [text('t2'), text('t1')] })], 'all');
    expect(rows.map((row) => row.key)).toEqual([
      'heading:goodDeeds',
      'good-deeds:sadaqah',
      'heading:sins',
      'sins:ghibah',
      'more:sins',
      'heading:texts',
      'text:t1',
      'text:t2',
    ]);
  });

  it('lists one chip alone', () => {
    const first = page({ sins: [topic('sins', 'ghibah')] }, { texts: 0, goodDeeds: 0, sins: 1, topics: 0 });
    expect(buildSearchRows([first], 'sins').map((row) => row.kind)).toEqual(['topic']);
    expect(buildSearchRows([first], 'texts')).toEqual([]);
    expect(buildSearchRows([], 'all')).toEqual([]);
  });

  it('opens a topic on its page, and a theme on its chip', () => {
    expect(searchTopicHref(topic('sins', 'ghibah').route)).toBe('/sins/ghibah');
    expect(searchTopicHref(topic('good-deeds', 'salah', 'salah-khushu').route)).toBe('/good-deeds/salah?theme=salah-khushu');
    expect(searchTopicHref(topic('branches', '12').route)).toBe('/branches/12');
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
