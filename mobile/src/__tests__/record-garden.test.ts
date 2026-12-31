/**
 * «سجلّي › بستان العادات»: where a bed's flowers sit (the month's flowers wrap in date order, Arabic starts on the right) and
 * which flower a tap means.
 */

import { FLOWER_BOX, type LocalDate } from '@thekra/practice-core';
import { flowerAt, FLOWER_SCALE, plotFlowers } from '../lib/practice/record-garden';

const dates = (n: number): LocalDate[] => Array.from({ length: n }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}` as LocalDate);

describe('plotFlowers', () => {
  it('starts at the right edge in Arabic and at the left one in English', () => {
    const w = FLOWER_BOX.width * FLOWER_SCALE;
    expect(plotFlowers(dates(1), 350, true).spots[0]!.x).toBeCloseTo(350 - w);
    expect(plotFlowers(dates(1), 350, false).spots[0]!.x).toBe(0);
  });

  it('wraps a full month onto two lines on a phone and keeps one line for a short one', () => {
    const month = plotFlowers(dates(30), 350, true);
    const h = FLOWER_BOX.height * FLOWER_SCALE;
    expect(new Set(month.spots.map((s) => s.y)).size).toBe(2);
    expect(month.bedHeight).toBeGreaterThan(2 * h);
    expect(plotFlowers(dates(5), 350, true).bedHeight).toBeCloseTo(h);
    expect(month.spots[0]!.x).toBeGreaterThan(month.spots[1]!.x);
  });
});

describe('flowerAt', () => {
  it('picks the flower under the finger, and the latest one on bare ground', () => {
    const plot = plotFlowers(dates(3), 350, true);
    const [first, second] = plot.spots;
    expect(flowerAt(plot, second!.x + plot.width / 2, second!.y + plot.height / 2)).toBe('2026-11-02');
    expect(flowerAt(plot, first!.x + plot.width / 2, first!.y + plot.height / 2)).toBe('2026-11-01');
    expect(flowerAt(plot, 20, 10)).toBe('2026-11-03');
    expect(flowerAt(plotFlowers([], 350, true), 10, 10)).toBeNull();
  });
});
