/** «وضع رمضان» in «سجلّي» shows only in Ramadan, or to end a season still running (owner, 2026-11-01). */

import { addDays, toHijri } from '@thekra/practice-core';
import { ramadanSeasonUntil, showRamadanBlock } from '../lib/practice/plan-view';

describe('«وضع رمضان»', () => {
  it('has no season outside Ramadan (no 30-day stand-in)', () => {
    expect(ramadanSeasonUntil('2026-11-01', 0)).toBeNull();
    expect(showRamadanBlock(null, false)).toBe(false);
    // A season still running from before stays reachable, so it can be ended.
    expect(showRamadanBlock(null, true)).toBe(true);
  });

  it('runs to the last day of Ramadan (Umm al-Qura with the user’s offset)', () => {
    // Find a day inside Ramadan 1448 without hard-coding the calendar.
    let day = '2027-01-15';
    while (toHijri(day, 0).month !== 9) day = addDays(day, 1);
    const until = ramadanSeasonUntil(day, 0);
    expect(until).not.toBeNull();
    expect(toHijri(until!, 0).month).toBe(9);
    expect(toHijri(addDays(until!, 1), 0).month).toBe(10);
    expect(showRamadanBlock(until, false)).toBe(true);
  });
});
