/** The home's day bar (owner round 10): the daily habits alone, and a count that matches the rows it lists. */
import { createPlan, emptyStore, logDone, logSlips, newMethod, setDayState, setFardTracking, upsertPlan, type Plan } from '@thekra/practice-core';
import type { CatalogHabit } from '../lib/practice/catalog-types';
import { homeDayHabits } from '../lib/home/day-habits';

const NOW = '2026-12-22T08:00:00.000Z';
const TODAY = '2026-12-22';
const HABITS = [
  { key: 'witr', kind: undefined },
  { key: 'sadaqah-weekly', kind: 'periodic' },
] as unknown as CatalogHabit[];

const plan = (id: string, habitKey: string, deedSlug: string): Plan =>
  createPlan({ id, habitKey, deedSlug, title: id, unit: 'times', amount: 1, activeDaysPerWeek: 7, slots: ['09:00'], createdOn: '2026-12-01' }, NOW);
const storeOf = (...plans: Plan[]) => plans.reduce((s, p) => upsertPlan(s, p, NOW), emptyStore());
const read = (store = emptyStore()) => homeDayHabits(store, TODAY, HABITS, {});

describe('homeDayHabits', () => {
  it('lists a habit of people’s rights and never counts it', () => {
    const right = createPlan({ id: 'r', deedSlug: 'adl', title: 'r', unit: 'slips', amount: 1, activeDaysPerWeek: 7, slots: ['21:00'], createdOn: '2026-12-01', method: newMethod('2026-12-01', { target: 0 }) }, NOW);
    const day = read(storeOf(plan('a', 'witr', 'nawafil'), logSlips(right, TODAY, 0, TODAY, NOW)));
    expect(day.shown.map((p) => p.id)).toEqual(['a', 'r']);
    expect(day).toMatchObject({ asked: 1, done: 0 });
  });

  it('has nothing to log before the first habit, even with the prayers tracked', () => {
    expect(read(setFardTracking(emptyStore(), true, NOW))).toEqual({ hasHabits: false, shown: [], asked: 0, done: 0 });
  });

  it('leaves the periodic acts out of the rows and out of the count', () => {
    const witr = logDone(plan('a', 'witr', 'nawafil'), TODAY, 1);
    const day = read(storeOf(witr, plan('b', 'sadaqah-weekly', 'sadaqah'), plan('c', 'custom-periodic', 'custom')));
    expect(day.shown.map((p) => p.id)).toEqual(['a']);
    expect(day).toMatchObject({ hasHabits: true, asked: 1, done: 1 });
    expect(read(storeOf(plan('b', 'sadaqah-weekly', 'sadaqah'))).hasHabits).toBe(false);
  });

  it('asks for nothing on an excused day, whose habits can still be ticked', () => {
    const day = read(setDayState(storeOf(plan('a', 'dhikr', 'dhikr')), TODAY, 'sick', TODAY, NOW));
    expect(day.shown).toHaveLength(1);
    expect(day.asked).toBe(0);
  });

  it('hides an act the day bars, and counts no row for it', () => {
    const day = read(setDayState(storeOf(plan('a', 'witr', 'nawafil'), plan('b', 'dhikr', 'dhikr')), TODAY, 'shari', TODAY, NOW));
    expect(day.shown.map((p) => p.id)).toEqual(['b']);
  });
});
