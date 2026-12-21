import { describe, expect, it } from 'vitest';
import {
  atharSpeakerGenitive,
  clearReadingSpot,
  parseReadingSpots,
  READING_SPOTS_MAX,
  readingListKey,
  readingSpotOf,
  setReadingSpot,
  type ReadingSpot,
} from '../src/index.js';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const T1 = '2026-12-19T08:00:00.000Z';
const T2 = '2026-12-19T09:00:00.000Z';

describe('«تابع من حيث توقفت»: the last text opened per list', () => {
  it('builds list keys for branches and good deeds', () => {
    expect(readingListKey('branch', 12)).toBe('branch:12');
    expect(readingListKey('deed', 'Salah')).toBe('deed:salah');
  });

  it('remembers one text per list and replaces it when another is opened', () => {
    let spots: ReadingSpot[] = [];
    spots = setReadingSpot(spots, 'branch:12', A, T1);
    spots = setReadingSpot(spots, 'deed:salah', A, T1);
    spots = setReadingSpot(spots, 'branch:12', B.toUpperCase(), T2);
    expect(readingSpotOf(spots, 'branch:12')).toBe(B);
    expect(readingSpotOf(spots, 'deed:salah')).toBe(A);
    expect(readingSpotOf(spots, 'branch:13')).toBeNull();
    expect(spots).toHaveLength(2);
  });

  it('ignores a bad list key or quote id', () => {
    const spots = setReadingSpot([], 'branch:12', A, T1);
    expect(setReadingSpot(spots, 'Branch 12', B, T2)).toEqual(spots);
    expect(setReadingSpot(spots, 'branch:12', 'not-an-id', T2)).toEqual(spots);
  });

  it('parses defensively: drops malformed rows, keeps the newest spot of a list', () => {
    const parsed = parseReadingSpots([
      { list: 'branch:1', quoteId: A, at: T1 },
      { list: 'branch:1', quoteId: B, at: T2 },
      { list: 'branch:2', quoteId: 'x', at: T1 },
      { list: 'branch:3', quoteId: A, at: 'yesterday' },
      null,
      'branch:4',
    ]);
    expect(parsed).toEqual([{ list: 'branch:1', quoteId: B, at: T2 }]);
    expect(parseReadingSpots('nope')).toEqual([]);
  });

  it(`keeps only the newest ${READING_SPOTS_MAX} lists`, () => {
    const raw = Array.from({ length: READING_SPOTS_MAX + 5 }, (_, i) => ({
      list: `branch:${i}`,
      quoteId: A,
      at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
    }));
    const parsed = parseReadingSpots(raw);
    expect(parsed).toHaveLength(READING_SPOTS_MAX);
    expect(readingSpotOf(parsed, 'branch:0')).toBeNull();
    expect(readingSpotOf(parsed, `branch:${READING_SPOTS_MAX + 4}`)).toBe(A);
  });

  it('forgets one list', () => {
    const spots = setReadingSpot(setReadingSpot([], 'branch:1', A, T1), 'branch:2', B, T2);
    expect(clearReadingSpot(spots, 'branch:1')).toEqual([{ list: 'branch:2', quoteId: B, at: T2 }]);
  });
});

describe('atharSpeakerGenitive', () => {
  it('puts a leading «أبو» in the genitive and leaves other names', () => {
    expect(atharSpeakerGenitive('أبو الدرداء')).toBe('أبي الدرداء');
    expect(atharSpeakerGenitive('أبو بكر الصديق')).toBe('أبي بكر الصديق');
    expect(atharSpeakerGenitive('أبي بن كعب')).toBe('أبي بن كعب');
    expect(atharSpeakerGenitive('علي بن أبي طالب')).toBe('علي بن أبي طالب');
    expect(atharSpeakerGenitive('الحسن البصري')).toBe('الحسن البصري');
  });
});
