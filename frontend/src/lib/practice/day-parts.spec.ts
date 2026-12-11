import { describe, expect, it } from 'vitest';
import type { Plan } from '@thekra/practice-core';
import { dayPartOf, groupByDayPart, habitDayPartOf } from './day-parts';

describe('dayPartOf (the app’s bands)', () => {
  it('reads a fixed first reminder against 10:00 and 18:00', () => {
    expect(dayPartOf({ slots: ['06:00'] })).toBe('start');
    expect(dayPartOf({ slots: ['10:00'] })).toBe('during');
    expect(dayPartOf({ slots: ['21:00', '07:00'] })).toBe('end');
  });

  it('reads a prayer anchor by its prayer', () => {
    expect(dayPartOf({ slots: ['05:00'], slotAnchors: ['after-fajr'] })).toBe('start');
    expect(dayPartOf({ slots: ['15:30'], slotAnchors: ['after-asr'] })).toBe('during');
    expect(dayPartOf({ slots: ['18:00'], slotAnchors: ['after-maghrib'] })).toBe('end');
  });

  it('reads a plan without a time as «خلال اليوم»', () => {
    expect(dayPartOf({ slots: [] })).toBe('during');
  });

  it('groups in order and leaves empty parts out', () => {
    const groups = groupByDayPart(['a', 'b', 'c'], (x) => (x === 'b' ? 'end' : 'start'));
    expect(groups).toEqual([
      { part: 'start', items: ['a', 'c'] },
      { part: 'end', items: ['b'] },
    ]);
  });
});

describe('habitDayPartOf («الصباح · النهار · المساء» of «عاداتي»)', () => {
  const plan = (slots: string[], slotAnchors?: Plan['slotAnchors']): Plan => ({ slots, ...(slotAnchors ? { slotAnchors } : {}) }) as Plan;

  it('reads the first slot against 12:00 and 18:00', () => {
    expect(habitDayPartOf(plan(['11:59']))).toBe('start');
    expect(habitDayPartOf(plan(['12:00']))).toBe('during');
    expect(habitDayPartOf(plan(['18:00']))).toBe('end');
  });

  it('keeps a habit tied to maghrib, isha or sleep in «المساء» even when maghrib is before 18:00', () => {
    const winter = { fajr: '05:30', dhuhr: '11:45', asr: '14:30', maghrib: '16:50', isha: '18:10' } as const;
    expect(habitDayPartOf(plan(['18:00'], ['after-maghrib']), winter)).toBe('end');
    expect(habitDayPartOf(plan(['21:00'], ['before-sleep']), winter)).toBe('end');
    expect(habitDayPartOf(plan(['05:00'], ['after-fajr']), winter)).toBe('start');
  });

  it('reads a habit without a slot as «النهار»', () => {
    expect(habitDayPartOf(plan([]))).toBe('during');
  });
});
