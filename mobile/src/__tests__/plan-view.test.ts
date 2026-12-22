/**
 * The «صحّح السجل» stepper: minutes by 5 (by 1 under 5), counts by 1, inside 0..max.
 */

import { addDays, createPlan, emptyStore, logDone, type LocalTime, type Plan } from '@thekra/practice-core';
import type { CatalogHabit } from '../lib/practice/catalog-types';
import { activeDaysFrom } from '../lib/practice/habits-view';
import { startingSlots } from '../lib/practice/deed-window';
import { fixLogStep, logsInParts, methodDraft, planFromHabit, planView, setupEstimate, showsMinimum } from '../lib/practice/plan-view';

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

describe('«منهجية الزلّات» in «أضف»', () => {
  const base = { titleAr: 'عادة', titleEn: 'Habit', unit: 'times', start: { far: 1, near: 1 }, defaultRule: { kind: 'daily' }, defaultSlots: ['21:00'], basis: 'organizational', evidence: [] };
  const sin = { ...base, key: 'deed-kidhb', deed: 'kidhb', slips: { ar: 'كذبة', en: 'a lie' } } as unknown as CatalogHabit;
  const worship = { ...base, key: 'quran', deed: 'quran', unit: 'minutes', start: { far: 2, near: 5 }, ceiling: 30 } as unknown as CatalogHabit;

  it('a sin needs its count now, and takes half of it as the near target when left as offered', () => {
    expect(methodDraft(sin, null, null).problem).toBe('currentRequired');
    const offered = methodDraft(sin, '٤', null);
    expect(offered).toMatchObject({ worship: false, problem: null, counts: { current: 4, target: 2 }, shownTarget: '2' });
    expect(methodDraft(sin, '4', '4').problem).toBe('targetBelow');
    expect(methodDraft(sin, '4', '').problem).toBe('targetBelow');
  });

  it('a sin that wrongs people has the near target 0 from the first day, whatever was typed (round 9, م1)', () => {
    const backbiting = { ...sin, slips: { ar: 'غيبة', en: 'backbiting', category: 'haqq_ibad' } } as unknown as CatalogHabit;
    expect(methodDraft(backbiting, '4', null)).toMatchObject({ problem: null, counts: { current: 4, target: 0 }, shownTarget: '0' });
    expect(methodDraft(backbiting, '4', '3').counts.target).toBe(0);
  });

  it('builds a slips plan with the method, its count and its near target', () => {
    const plan = planFromHabit({ id: 'p', habit: sin, amount: 1, slots: ['21:00'], activeDaysPerWeek: 7, rule: { kind: 'daily' }, today: '2026-12-22', locale: 'ar', current: 4, target: 2 });
    expect(plan.unit).toBe('slips');
    expect(plan.method).toMatchObject({ from: '2026-12-22', runFrom: '2026-12-22', current: 4, target: 2 });
  });

  it('an act of worship asks «عددك الآن» and «هدفك», with no problem to block', () => {
    expect(methodDraft(worship, null, null)).toMatchObject({ worship: true, problem: null, counts: {} });
    expect(methodDraft(worship, '0', '5').counts).toEqual({ current: 0 });
  });
});

describe('«العودة بعد انقطاع» (round 9, م8، ش-4)', () => {
  const quiet = (extra: Partial<Plan>): Plan => {
    const p = createPlan({ id: 'p', deedSlug: 'quran', title: 'p', unit: 'count', amount: 10, activeDaysPerWeek: 7, slots: ['09:00'], createdOn: '2026-11-01' }, '2026-11-01T00:00:00.000Z');
    return { ...p, minimum: 5, log: { '2026-11-01': 10 }, ...extra };
  };

  it('never offers less than the minimum, and nothing when it would not lower the plan', () => {
    const view = planView(quiet({}), '2026-11-20');
    expect(view.relapse).toBe(true);
    expect(view.relapseAmount).toBeGreaterThanOrEqual(5);
    expect(view.relapseAmount).toBeLessThan(10);
    expect(planView(quiet({ amount: 5 }), '2026-11-20').relapse).toBe(false);
  });

  it('leaves a method habit to its own relapse', () => {
    expect(planView(quiet({ method: { from: '2026-11-01', runFrom: '2026-11-01' } }), '2026-11-20').relapse).toBe(false);
  });

  it('reads the catalog rule: a Friday habit kept every Friday is no relapse on Friday (cycle 2, ر2)', () => {
    let p = quiet({ activeDaysPerWeek: 1, log: {}, createdOn: '2026-11-06' });
    for (let d = '2026-11-06'; d < '2026-12-18'; d = addDays(d, 7)) p = logDone(p, d, 10);
    const planDays = { hijriOffset: 0, defaultRuleOf: () => ({ kind: 'weekdays' as const, days: [5] }) };
    expect(planView(p, '2026-12-18').relapse).toBe(true);
    expect(planView(p, '2026-12-18', { store: emptyStore(), planDays }).relapse).toBe(false);
  });
});

describe('the habit page head and log (round 9 ت-18, ت-8)', () => {
  const NOW = '2026-12-01T08:00:00.000Z';
  const duha = (amount: number, minimum?: number) => ({
    ...createPlan({ id: 'd', deedSlug: 'duha', title: 'الضحى', unit: 'count', amount, activeDaysPerWeek: 7, slots: ['09:00'], createdOn: '2026-12-01' }, NOW),
    ...(minimum !== undefined ? { minimum } : {}),
  });

  it('shows «القدر الأدنى» only when it is below the amount', () => {
    expect(showsMinimum(duha(1))).toBe(false);
    expect(showsMinimum(duha(2, 2))).toBe(false);
    expect(showsMinimum(duha(4, 1))).toBe(true);
  });

  it('logs a prayer counted in rak\'ahs whole: no «+1», no typed part', () => {
    expect(logsInParts('pairs')).toBe(false);
    expect(logsInParts('odd')).toBe(false);
    expect(logsInParts(undefined)).toBe(true);
  });
});
