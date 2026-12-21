/**
 * The «صحّح السجل» stepper: minutes by 5 (by 1 under 5), counts by 1, inside 0..max.
 */

import type { LocalTime } from '@thekra/practice-core';
import type { CatalogHabit } from '../lib/practice/catalog-types';
import { activeDaysFrom } from '../lib/practice/habits-view';
import { startingSlots } from '../lib/practice/deed-window';
import { fixLogStep, planFromHabit, setupEstimate } from '../lib/practice/plan-view';

describe('fixLogStep', () => {
  it('steps minutes by 5 from 5 up, by 1 below', () => {
    expect(fixLogStep(0, 'minutes', 1, 1000)).toBe(1);
    expect(fixLogStep(4, 'minutes', 1, 1000)).toBe(5);
    expect(fixLogStep(5, 'minutes', 1, 1000)).toBe(10);
    expect(fixLogStep(7, 'minutes', 1, 1000)).toBe(10);
    expect(fixLogStep(10, 'minutes', -1, 1000)).toBe(5);
    expect(fixLogStep(7, 'minutes', -1, 1000)).toBe(5);
    expect(fixLogStep(5, 'minutes', -1, 1000)).toBe(4);
    expect(fixLogStep(1, 'minutes', -1, 1000)).toBe(0);
  });

  it('steps counts and times by 1', () => {
    expect(fixLogStep(5, 'count', 1, 1000)).toBe(6);
    expect(fixLogStep(5, 'times', -1, 1000)).toBe(4);
  });

  it('stays inside 0..max', () => {
    expect(fixLogStep(0, 'count', -1, 1000)).toBe(0);
    expect(fixLogStep(998, 'minutes', 1, 1000)).toBe(1000);
  });
});

describe('a habit on one weekday (QA round 5)', () => {
  it('builds a valid plan for «قيام ليلة الجمعة» (one day picked) instead of throwing «Invalid plan»', () => {
    const habit = {
      key: 'qiyam',
      titleAr: 'قيام الليل',
      titleEn: 'Night prayer',
      deed: 'qiyam',
      unit: 'times',
      unitLabelAr: 'ركعة',
      unitLabelEn: 'rak‘ah',
      start: { far: 2, near: 2 },
      defaultRule: { kind: 'weekdays', days: [5] },
      defaultSlots: ['04:00'],
      basis: 'text',
      evidence: [],
    } as unknown as CatalogHabit;
    const make = () =>
      planFromHabit({ id: 'p', habit, amount: 2, slots: ['04:00'], activeDaysPerWeek: activeDaysFrom([5], 3), rule: habit.defaultRule, today: '2026-11-07', locale: 'ar' });
    expect(make).not.toThrow();
    expect(make().rule).toEqual({ kind: 'weekdays', days: [5] });
  });
});

describe('opening the add screen on a habit (?habit=…, «تخطَّ», «اجعلها عادة»)', () => {
  it('builds the first-render preview from the starting times, even for a habit that suggests none', () => {
    const habit = {
      key: 'plain',
      titleAr: 'عادة',
      titleEn: 'Habit',
      deed: 'plain',
      unit: 'minutes',
      start: { far: 5, near: 5 },
      defaultRule: { kind: 'daily' },
      defaultSlots: [],
      basis: 'text',
      evidence: [],
    } as unknown as CatalogHabit;
    const slots = startingSlots(habit.defaultSlots, habit.window) as LocalTime[];
    expect(slots.length).toBeGreaterThan(0);
    const plan = planFromHabit({ id: 'preview', habit, amount: 5, slots, activeDaysPerWeek: 7, rule: habit.defaultRule, today: '2026-11-07', locale: 'ar' });
    expect(plan.slots).toEqual(['10:00']);
  });
});

describe('«وقتها المتوقع» of «أضف» (owner round 8, W2, W4, W8)', () => {
  const base = { key: 'h', titleAr: 'عادة', titleEn: 'Habit', deed: 'h', start: { far: 2, near: 2 }, defaultRule: { kind: 'daily' }, defaultSlots: [], basis: 'text', evidence: [] };
  const rakaat = { ...base, unit: 'rakaat', unitSeconds: 150 } as unknown as CatalogHabit;

  it('asks nothing of a habit counted in minutes or with no time of its own', () => {
    for (const habit of [{ ...base, unit: 'minutes' }, { ...base, unit: 'times' }] as unknown as CatalogHabit[]) {
      expect(setupEstimate(habit, 2, '0')).toEqual({ estimate: 0, problem: null, unitMinutes: undefined });
    }
  });

  it('offers the estimate filled, and takes typed minutes from 1 to 180', () => {
    expect(setupEstimate(rakaat, 2, null)).toMatchObject({ estimate: 5, problem: null });
    expect(setupEstimate(rakaat, 2, '١٨٠')).toMatchObject({ problem: null, unitMinutes: 90 });
  });

  it('names an empty or zero time, and a time past 180 minutes', () => {
    expect(setupEstimate(rakaat, 2, '').problem).toBe('required');
    expect(setupEstimate(rakaat, 2, '0').problem).toBe('required');
    expect(setupEstimate(rakaat, 2, '181').problem).toBe('tooMuch');
  });
});
