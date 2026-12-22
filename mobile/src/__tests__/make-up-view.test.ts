/** Round 10: what the screens say of a missed day and of an excused one (practice-core decides what is offered). */

import { createPlan, dayStateOn, emptyStore, newMethod, setDayState, updateSettings, upsertPlan, type MakeUpOffered, type Plan } from '@thekra/practice-core';
import { SIN_RETURN_VERSE, type CatalogHabit } from '../lib/practice/catalog-types';
import { habitMakeUpView, makeUpEntryDay, proposedDeeds } from '../lib/practice/habits-view';
import { dayStateNameKey } from '../lib/practice/hub-view';
import { parsePrefs } from '../lib/practice/prefs';

const TODAY = '2026-12-22';
const NOW = '2026-12-22T10:00:00.000Z';

const plan = (over: Partial<Parameters<typeof createPlan>[0]> = {}): Plan =>
  createPlan({ id: 'p', habitKey: 'quran-wird', deedSlug: 'quran', title: 'ورد', unit: 'minutes', amount: 5, activeDaysPerWeek: 7, slots: ['06:00'], createdOn: '2026-12-01', ...over }, NOW);

const own = { kind: 'later', until: { days: 7 }, lineAr: 'سطرها', lineEn: 'Its line', basis: 'text', evidence: ['e1'] };
const habits = [{ key: 'quran-wird', titleAr: 'ورد القرآن', titleEn: 'Quran', kind: 'daily', makeup: own }] as unknown as CatalogHabit[];
const sinReturns = { lineAr: 'سطر العودة', lineEn: 'Return', choices: ['quran-wird'], sins: {} };
const customMakeUp = { habit: { lineAr: 'عادة', lineEn: 'Habit' }, periodic: { lineAr: 'دوري', lineEn: 'Periodic' } };
const later = (over: Partial<Extract<MakeUpOffered, { kind: 'later' }>> = {}): Extract<MakeUpOffered, { kind: 'later' }> => ({
  kind: 'later',
  date: '2026-12-19',
  isOpen: true,
  window: { from: { date: '2026-12-20', time: '00:00' }, until: { date: '2026-12-22', time: '00:00' }, lastDay: '2026-12-21' },
  ...over,
});

describe('the rule and the words of a missed day', () => {
  it('takes the catalog’s own first, then the default of a habit the member wrote', () => {
    expect(habitMakeUpView(plan(), { habits, customMakeUp }, 'ar')).toMatchObject({ line: 'سطرها', evidence: ['e1'] });
    expect(habitMakeUpView(plan({ habitKey: undefined }), { habits, customMakeUp }, 'en')).toMatchObject({ line: 'Habit', evidence: [] });
  });

  it('answers a slip with the return and its verse, never with a make-up', () => {
    const view = habitMakeUpView(plan({ habitKey: undefined, unit: 'slips', amount: 1, method: newMethod('2026-12-01', { current: 3, target: 0 }) }), { habits, customMakeUp, sinReturns }, 'ar');
    expect(view).toEqual({ rule: { kind: 'substitute', substitutes: ['quran-wird'] }, line: 'سطر العودة', evidence: [SIN_RETURN_VERSE] });
  });

  it('says nothing while an older server sends none of it', () => {
    expect(habitMakeUpView(plan({ habitKey: undefined }), { habits }, 'ar')).toBeNull();
    expect(habitMakeUpView(plan({ habitKey: undefined, unit: 'slips', amount: 1, method: newMethod('2026-12-01', { current: 3, target: 0 }) }), { habits }, 'ar')).toBeNull();
  });

  it('leaves out a proposed deed the catalog does not hold', () => {
    expect(proposedDeeds(['gone', 'quran-wird'], habits).map((h) => h.key)).toEqual(['quran-wird']);
  });
});

describe('the day an act is entered on', () => {
  const store = upsertPlan(emptyStore(), plan(), NOW);
  it('is today while its time is open, and the last day of its window afterwards', () => {
    expect(makeUpEntryDay(store, plan(), later(), TODAY)).toBe(TODAY);
    expect(makeUpEntryDay(store, plan(), later({ isOpen: false }), TODAY)).toBe('2026-12-21');
  });

  it('is none for a day that is already kept', () => {
    expect(makeUpEntryDay(store, { ...plan(), log: { '2026-12-19': 5 } }, later(), TODAY)).toBeNull();
  });
});

describe('the name of an excused day outside «فرائضي»', () => {
  it('is «يوم عذر» where the reason is not known, as on a second device', () => {
    const other = { ...emptyStore(), settings: { ...emptyStore().settings, excusedDays: [TODAY] } };
    expect(dayStateNameKey(dayStateOn(other, TODAY))).toBe('habitsHub.dayState.states.excused');
  });

  it('never says the reason of a legal bar', () => {
    const hers = setDayState(updateSettings(emptyStore(), { gender: 'female' }, NOW), TODAY, 'shari', TODAY, NOW);
    expect(dayStateNameKey(dayStateOn(hers, TODAY))).toBe('habitsHub.dayState.states.excused');
    const ill = setDayState(emptyStore(), TODAY, 'sick', TODAY, NOW);
    expect(dayStateNameKey(dayStateOn(ill, TODAY))).toBe('habitsHub.dayState.states.sick');
  });
});

it('«لاحقًا» on the question of gender is remembered on the device', () => {
  expect(parsePrefs({ v: 1 }).genderPostponed).toBe(false);
  expect(parsePrefs({ v: 1, genderPostponed: true }).genderPostponed).toBe(true);
});
