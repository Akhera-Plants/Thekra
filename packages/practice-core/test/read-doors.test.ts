/** The doors of «المقروء» (owner, 2026-12-22): grouping, counts and the list under a door or one topic of it. */
import { describe, expect, it } from 'vitest';
import { AKHIRA_TOPIC, readDoorGroups, readIdsUnder, readTopics, type QuoteTopicsAnswer } from '../src/index.js';

const ids = ['a', 'b', 'c', 'd', 'e'];
const topic = (kind: QuoteTopicsAnswer['topics'][number]['kind'], slug: string, quotes: number[]) => ({ kind, slug, nameAr: slug, name: null, quotes });
const answer: QuoteTopicsAnswer = {
  topics: [
    topic('branch', '1', [0, 3]),
    topic('good-deed', AKHIRA_TOPIC, [1]),
    topic('good-deed', 'birr', [0]),
    topic('good-deed', 'dhikr', [0, 1]),
    topic('sin', 'ghiba', [0, 2]),
  ],
  unpublished: [4],
};
const { topics, unpublished } = readTopics(ids, answer);

describe('the doors of «المقروء»', () => {
  it('gives the ids back and keeps «تذكّر الآخرة» a door of its own', () => {
    expect(unpublished).toEqual(['e']);
    expect(topics.find((t) => t.slug === AKHIRA_TOPIC)).toMatchObject({ door: 'akhira', quoteIds: ['b'] });
    expect(readTopics(['a'], { topics: [topic('sin', 'x', [0, 9])], unpublished: [7] })).toMatchObject({ topics: [{ quoteIds: ['a'] }], unpublished: [] });
  });

  it('counts a text once in each door it belongs to, and leaves out a door without a text', () => {
    const groups = readDoorGroups(topics, new Set(ids));
    expect(groups.map((g) => [g.door, g.count])).toEqual([['good-deeds', 2], ['sins', 2], ['akhira', 1], ['branches', 2]]);
    expect(groups[0]!.topics.map((t) => [t.slug, t.count])).toEqual([['dhikr', 2], ['birr', 1]]);
    expect(readDoorGroups(topics.filter((t) => t.door === 'sins'), new Set(ids)).map((g) => g.door)).toEqual(['sins']);
  });

  it('stops counting a text marked unread, without moving the topics or dropping the door', () => {
    const [deeds, sins] = readDoorGroups(topics, new Set(['b']));
    expect(deeds).toMatchObject({ count: 1, topics: [{ slug: 'dhikr', count: 1 }, { slug: 'birr', count: 0 }] });
    expect(sins).toMatchObject({ door: 'sins', count: 0 });
  });

  it('keeps the list’s order under a door and under one topic', () => {
    expect(readIdsUnder(['d', 'c', 'b', 'a'], topics, 'good-deeds', null)).toEqual(['b', 'a']);
    expect(readIdsUnder(['d', 'c', 'b', 'a'], topics, 'good-deeds', 'birr')).toEqual(['a']);
    expect(readIdsUnder(ids, topics, 'sins', 'dhikr')).toEqual([]);
  });
});
