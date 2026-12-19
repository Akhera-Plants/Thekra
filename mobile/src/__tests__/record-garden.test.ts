/**
 * «سجلّي › بستان»: where a bed's flowers sit (a week keeps each day's column, a month wraps its flowers in date order,
 * Arabic starts on the right) and which flower a tap means.
 */

import { FLOWER_BOX, type LocalDate } from '@thekra/practice-core';
import { flowerAt, MONTH_FLOWER_SCALE, plotFlowers, WEEK_FLOWER_SCALE } from '../lib/practice/record-garden';

const WEEK: LocalDate[] = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const dates = (n: number): LocalDate[] => Array.from({ length: n }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}` as LocalDate);

describe('plotFlowers', () => {
  it('puts a week flower in the middle of its day column, from the right in Arabic', () => {
    const w = FLOWER_BOX.width * WEEK_FLOWER_SCALE;
    const rtl = plotFlowers(['2026-12-12', '2026-12-18'], 350, true, WEEK);
    expect(rtl.spots.map((s) => Math.round(s.x + w / 2))).toEqual([325, 25]);
    const ltr = plotFlowers(['2026-12-12'], 350, false, WEEK);
    expect(Math.round(ltr.spots[0]!.x + w / 2)).toBe(25);
  });

  it('leaves out a date that is not one of the week days', () => {
    expect(plotFlowers(['2026-12-30'], 350, true, WEEK).spots).toEqual([]);
  });

  it('wraps a full month onto two lines on a phone and keeps one line for a short one', () => {
    const month = plotFlowers(dates(30), 350, true);
    const h = FLOWER_BOX.height * MONTH_FLOWER_SCALE;
    expect(new Set(month.spots.map((s) => s.y)).size).toBe(2);
    expect(month.bedHeight).toBeGreaterThan(2 * h);
    expect(plotFlowers(dates(5), 350, true).bedHeight).toBeCloseTo(h);
    expect(month.spots[0]!.x).toBeGreaterThan(month.spots[1]!.x);
  });
});

describe('flowerAt', () => {
  it('picks the flower under the finger, and the latest one on bare ground', () => {
    const plot = plotFlowers(['2026-12-12', '2026-12-15'], 350, true, WEEK);
    const spot = plot.spots[1]!;
    expect(flowerAt(plot, spot.x + plot.width / 2, spot.y + plot.height / 2)).toBe('2026-12-15');
    expect(flowerAt(plot, 100, 20)).toBe('2026-12-15');
    expect(flowerAt(plot, 330, 30)).toBe('2026-12-12');
    expect(flowerAt(plotFlowers([], 350, true, WEEK), 10, 10)).toBeNull();
  });
});
