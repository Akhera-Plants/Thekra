import { describe, expect, it } from 'vitest';
import { addDays, createPlan, emptyStore, logSlips, newMethod, setDayState, upsertPlan, type HabitMakeUp, type Plan, type Store } from '@thekra/practice-core';
import type { PracticeCatalog, PracticeHabit } from '@/lib/types/practice';
import { missedDayOf } from './make-up';

const TODAY = '2026-12-22';
const YESTERDAY = addDays(TODAY, -1);
const LINE = { lineAr: 'سطر', lineEn: 'line' };
const catalog = {
  customMakeUp: { habit: { lineAr: 'عادة', lineEn: 'habit' }, periodic: { lineAr: 'دوري', lineEn: 'periodic' } },
  sinReturns: { ...LINE, choices: ['deed-dua'], sins: {} },
} as unknown as PracticeCatalog;

const daily = (key: string): Plan =>
  createPlan({ id: key, habitKey: key, deedSlug: 'x', title: key, unit: 'times', amount: 1, activeDaysPerWeek: 7, slots: ['08:00'], createdOn: YESTERDAY });
const storeOf = (plan: Plan): Store => upsertPlan(emptyStore(), plan);

function missed(store: Store, time: string, makeup?: HabitMakeUp, today = TODAY) {
  const [plan] = store.plans;
  const habits = new Map<string, PracticeHabit>(makeup ? [[plan!.habitKey!, { key: plan!.habitKey, makeup } as unknown as PracticeHabit]] : []);
  return missedDayOf(plan!, { store, catalog, habits, planDays: {}, today, time, prayerTimesOn: () => undefined });
}

const untilDhuhr: HabitMakeUp = { kind: 'later', until: { event: 'next-dhuhr' }, basis: 'text', evidence: ['e'], ...LINE };

describe('missedDayOf', () => {
  it('offers the act today while its time is open, with its limit', () => {
    expect(missed(storeOf(daily('wird')), '08:00', untilDhuhr)).toMatchObject({ date: YESTERDAY, end: { key: 'dhuhr' }, evidence: ['e'], offered: { kind: 'later', isOpen: true, on: TODAY } });
  });

  it('states no limit beside a suggestion that waits for the sheikh', () => {
    expect(missed(storeOf(daily('wird')), '08:00', { ...untilDhuhr, evidence: [], suggested: true })?.end).toBeNull();
  });

  it('after its time, only an act done inside the window can be entered, on a day of that window', () => {
    const later = missed(storeOf(daily('wird')), '20:00', untilDhuhr, addDays(TODAY, 1));
    // The last asked day is the 22nd by then: its window ends at noon of the 23rd.
    expect(later).toMatchObject({ date: TODAY, end: null, offered: { isOpen: false, on: addDays(TODAY, 1) } });
  });

  it('offers other good deeds for a day that stays a slip', () => {
    const makeup: HabitMakeUp = { kind: 'substitute', substitutes: ['salam'], basis: 'organizational', evidence: [], ...LINE };
    expect(missed(storeOf(daily('smile')), '08:00', makeup)).toMatchObject({ offered: { kind: 'substitute', substitutes: ['salam'] } });
  });

  it("uses the catalog's words for a habit of the member's own", () => {
    expect(missed(storeOf(daily('own')), '08:00')).toMatchObject({ lineAr: 'عادة', end: { key: 'today' } });
  });

  it('answers a slip with the deeds every sin offers when its habit names none', () => {
    const plan = createPlan({ id: 's', habitKey: 's', deedSlug: 'x', title: 's', unit: 'slips', amount: 1, activeDaysPerWeek: 7, slots: ['08:00'], createdOn: YESTERDAY, method: newMethod(YESTERDAY, { target: 0 }) });
    expect(missed(storeOf(logSlips(plan, TODAY, 1, TODAY)), '08:00')).toMatchObject({ date: TODAY, offered: { kind: 'substitute', substitutes: ['deed-dua'] } });
  });

  it('offers nothing for an excused day, nor before the catalog arrives', () => {
    const store = storeOf(daily('own'));
    expect(missed(setDayState(store, YESTERDAY, 'sick', TODAY), '08:00')).toBeNull();
    expect(missedDayOf(store.plans[0]!, { store, catalog: undefined, habits: new Map(), planDays: {}, today: TODAY, time: '08:00', prayerTimesOn: () => undefined })).toBeNull();
  });
});
