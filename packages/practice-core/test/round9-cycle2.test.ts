/**
 * Round 9, second review cycle («cycle2_core_backend.md», ر2 and on): each test failed before its fix.
 */
import { describe, expect, it } from 'vitest';
import {
  addDays,
  adoptMethod,
  commitmentRates,
  createPlan,
  emptyStore,
  isDailyPlan,
  logDone,
  planScheduleIn,
  planStatusIn,
  setDayState,
  status,
  type Plan,
  type Rule,
  type Store,
} from '../src/index.js';

const NOW = '2026-12-22T08:00:00.000Z';
const store = (...plans: Plan[]): Store => ({ ...emptyStore(), plans });

function habit(id: string, createdOn: string, extra: Partial<Parameters<typeof createPlan>[0]> = {}): Plan {
  return createPlan({ id, deedSlug: 'quran', title: id, unit: 'count', amount: 4, activeDaysPerWeek: 7, slots: ['09:00'], createdOn, ...extra }, NOW);
}

describe('ر2: relapse and commitment read the catalog rule and the excused days (W2-2, W2-6)', () => {
  const friday: Rule = { kind: 'weekdays', days: [5] };

  it('a catalog Friday habit logged every Friday is no relapse on Friday morning', () => {
    let p = habit('kahf', '2026-11-06', { activeDaysPerWeek: 1 });
    for (let d = '2026-11-06'; d < '2026-12-18'; d = addDays(d, 7)) p = logDone(p, d, 4);
    const s = store(p);
    const opts = { defaultRuleOf: () => friday };
    expect(status(p, '2026-12-18')).toBe('relapse');
    expect(planStatusIn(s, p, '2026-12-18', opts)).toBe('ok');
  });

  it('a week of travel after logging is no relapse', () => {
    let p = habit('q', '2026-11-01');
    for (let d = '2026-11-01'; d <= '2026-12-10'; d = addDays(d, 1)) p = logDone(p, d, 4);
    let s = store(p);
    for (let d = '2026-12-11'; d <= '2026-12-18'; d = addDays(d, 1)) s = setDayState(s, d, 'travel', d, NOW);
    expect(status(p, '2026-12-18')).toBe('relapse');
    expect(planStatusIn(s, p, '2026-12-18')).toBe('ok');
  });

  it('the forbidden fasting days leave the commitment target of a catalog Monday/Thursday fast', () => {
    let p = habit('mt', '2027-05-01', { deedSlug: 'siyam', unit: 'times', amount: 1, activeDaysPerWeek: 2 });
    for (const d of ['2027-05-10', '2027-05-13', '2027-05-20']) p = logDone(p, d, 1);
    const s = store(p);
    const monThu: Rule = { kind: 'weekdays', days: [1, 4] };
    expect(commitmentRates(s, '2027-05-24', { days: 14 })[0]?.percent).toBe(75);
    expect(commitmentRates(s, '2027-05-24', { days: 14, defaultRuleOf: () => monThu })[0]?.percent).toBe(100);
  });

  it('takes the Hijri offset from the store when none is given', () => {
    const s: Store = { ...store(), settings: { ...emptyStore().settings, hijriOffset: 1 } };
    expect(planScheduleIn(s, habit('a', '2026-12-01')).hijriOffset).toBe(1);
    expect(planScheduleIn(s, habit('a', '2026-12-01'), { hijriOffset: -1 }).hijriOffset).toBe(-1);
  });
});

describe('ر3: a catalog habit of three days a week takes no method (S10, م18)', () => {
  it('is not daily with the catalog daily rule', () => {
    const duha = habit('duha', '2026-12-01', { deedSlug: 'nawafil', unit: 'times', amount: 2, activeDaysPerWeek: 3 });
    expect(isDailyPlan(duha, { kind: 'daily' })).toBe(false);
    expect(adoptMethod(duha, '2026-12-21', { kind: 'daily' }).method).toBeUndefined();
    expect(adoptMethod(habit('q', '2026-12-01'), '2026-12-21', { kind: 'daily' }).method).toBeDefined();
  });
});
