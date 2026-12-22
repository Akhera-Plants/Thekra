import { describe, expect, it } from 'vitest';
import {
  createCustomPeriodic,
  pausePlan,
  checkIn,
  createPlan,
  createRelative,
  deletePlan,
  emptyStore,
  limits,
  logContact,
  logDone,
  startProgram,
  upsertPlan,
  upsertRelative,
  type Plan,
  type Rule,
  type Store,
} from '@thekra/practice-core';
import type { PracticeHabit } from '@/lib/types/practice';
import { limitOptions, periodicTemplates, planFromTemplate } from './limits';
import { planDayOptions } from './plans';
import ar from '../../../messages/ar.json';
import en from '../../../messages/en.json';
import {
  hasBegunPractice,
  JUMUA_TITLES,
  jumuaPlanOf,
  periodicActsOnly,
  periodicHref,
  splitWirdDay,
  wirdDay,
  wirdSummary,
  type WirdDay,
} from './wird';

const HABIT: PracticeHabit = {
  key: 'duha',
  titleAr: 'صلاة الضحى',
  titleEn: 'Duha prayer',
  deed: 'nawafil',
  unit: 'times',
  unitLabelAr: 'ركعتان',
  unitLabelEn: "two rak'ahs",
  start: { far: 1, near: 1 },
  defaultRule: { kind: 'daily' },
  defaultSlots: ['09:30'],
  basis: 'text',
  evidence: [],
};

const T = '2026-10-28T10:00:00.000Z';
const TODAY = '2026-10-28'; // a Wednesday
const friday: Rule = { kind: 'weekdays', days: [5] };

const plan = (id: string, extra: Partial<Plan> = {}): Plan => ({
  ...createPlan({ id, deedSlug: 'duha', title: id, unit: 'count', amount: 1, activeDaysPerWeek: 4, slots: ['09:30'], createdOn: '2026-10-20' }, T),
  ...extra,
});

function storeOf(...plans: Plan[]): Store {
  return plans.reduce((s, p) => upsertPlan(s, p, T), emptyStore());
}

describe('wirdDay', () => {
  it('lists open tasks first, done ones after, and off-day habits apart', () => {
    let s = storeOf(logDone(plan('a'), TODAY, 1), plan('b'), plan('fri', { rule: friday }));
    s = upsertRelative(s, createRelative({ id: 'r1', name: 'خالتي', relation: '', rule: { kind: 'everyNDays', n: 7, anchor: '2026-10-01' } }, T), T);
    const day = wirdDay(s, TODAY);
    expect(day.open.map((i) => (i.kind === 'habit' ? i.planId : i.kind))).toEqual(['b', 'relative']);
    expect(day.done.map((i) => (i.kind === 'habit' ? i.planId : i.kind))).toEqual(['a']);
    expect(day.offDay.map((i) => i.planId)).toEqual(['fri']);
    expect(day.occasions).toEqual([]);
  });

  it('puts today\'s occasion on its own line and keeps the private check-in generic', () => {
    const program = startProgram({ sinSlug: 'ghibah', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: '2026-10-20' }, T);
    const s: Store = { ...storeOf(), programs: [checkIn(program, TODAY, 'held', undefined, T)] };
    const day = wirdDay(s, TODAY, {
      occasions: [{ key: 'wed', titleAr: 'الأربعاء', titleEn: 'Wednesday', deed: 'siyam', rule: { kind: 'weekdays', days: [3] } }],
    });
    expect(day.occasions.map((o) => o.key)).toEqual(['wed']);
    expect(day.done).toEqual([{ kind: 'program', done: true }]);
    expect(JSON.stringify(day)).not.toContain('ghibah');
  });
});

describe('limits and templates', () => {
  it('a plan from a periodic template is a periodic act, not a sapling; a people template makes no plan', () => {
    const habits = new Map<string, PracticeHabit>([
      ['sadaqah-weekly', { ...HABIT, key: 'sadaqah-weekly', kind: 'periodic', defaultRule: { kind: 'weekdays', days: [5] } }],
      ['silat-ar-rahim', { ...HABIT, key: 'silat-ar-rahim', kind: 'periodic', people: 'kin' }],
      ['duha', HABIT],
    ]);
    const weekly = planFromTemplate(habits.get('sadaqah-weekly') as PracticeHabit, TODAY, 'p1');
    expect(weekly).toMatchObject({ habitKey: 'sadaqah-weekly', activeDaysPerWeek: 2, createdOn: TODAY });
    expect(weekly.rule).toBeUndefined();
    expect(() => planFromTemplate(habits.get('silat-ar-rahim') as PracticeHabit, TODAY)).toThrow();
    const s = storeOf(weekly, plan('a'), plan('b'), plan('c'));
    const l = limits(s, TODAY, limitOptions(habits));
    expect(l.sapling).toMatchObject({ count: 3, full: true });
    expect(l.periodic.count).toBe(1);
    expect(periodicTemplates([...habits.values()]).map((h) => h.key)).toEqual(['silat-ar-rahim', 'sadaqah-weekly']);
  });
});

describe('wirdSummary', () => {
  it('counts what is left today and the streak', () => {
    const a = ['2026-10-26', '2026-10-27'].reduce((p, d) => logDone(p, d, 1), plan('a'));
    const s = storeOf(a, plan('b', { createdOn: TODAY }));
    expect(wirdSummary(s, TODAY)).toEqual({ remaining: 2, streak: 2, longest: 2, display: { kind: 'current', current: 2, longest: 2 }, hasPlans: true });
    const done = { ...s, plans: s.plans.map((p) => logDone(p, TODAY, 1)) };
    expect(wirdSummary(done, TODAY)).toMatchObject({ remaining: 0, streak: 3 });
  });

  it('is empty without plans; a relative alone is left but has no streak', () => {
    expect(wirdSummary(emptyStore(), TODAY)).toEqual({ remaining: 0, streak: 0, longest: 0, display: { kind: 'none' }, hasPlans: false });
    let s = upsertRelative(emptyStore(), createRelative({ id: 'r', name: 'خالي', relation: '', rule: { kind: 'everyNDays', n: 7, anchor: '2026-10-01' } }, T), T);
    expect(wirdSummary(s, TODAY)).toMatchObject({ remaining: 1, hasPlans: false });
    s = { ...s, relatives: s.relatives.map((r) => logContact(r, TODAY)) };
    expect(wirdSummary(s, TODAY).remaining).toBe(0);
  });
});

describe('periodicHref', () => {
  it('opens a relative on the kinship page and a habit on its plan', () => {
    expect(periodicHref({ kind: 'relative', id: 'r1', next: TODAY })).toBe('/practice/periodic');
    expect(periodicHref({ kind: 'habit', id: 'p1', next: null })).toBe('/practice/habits/p1');
  });
});

describe('periodicActsOnly', () => {
  it('lists periodic-template plans and never a habit on a weekly rule', () => {
    const habits = new Map<string, PracticeHabit>([
      ['sadaqah-weekly', { ...HABIT, key: 'sadaqah-weekly', kind: 'periodic', defaultRule: friday }],
      ['duha', HABIT],
    ]);
    const weekly = planFromTemplate(habits.get('sadaqah-weekly') as PracticeHabit, TODAY, 'p1');
    const duhaFridays = plan('d', { habitKey: 'duha', rule: friday });
    const s = storeOf(weekly, duhaFridays);
    const opts = planDayOptions(habits, 0);
    const ids = periodicActsOnly(s, TODAY, opts, habits).map((a) => a.id);
    expect(ids).toEqual(['p1']);
  });
});

describe('«ورد اليوم» lists (round 5)', () => {
  it('splits the day into habits and the periodic acts due', () => {
    const habit = (planId: string) => ({ kind: 'habit' as const, planId, required: 1, done: 0, remaining: 1, complete: false });
    const day: WirdDay = {
      occasions: [],
      open: [habit('h1'), habit('p1'), { kind: 'relative', relativeId: 'r1', done: false, overdueDays: 2 }],
      done: [{ ...habit('h2'), done: 1, remaining: 0, complete: true }],
      offDay: [habit('h3'), habit('p2')],
    };
    const { habits, periodic } = splitWirdDay(day, (id) => id.startsWith('p'));
    expect(habits.open.map((i) => (i.kind === 'habit' ? i.planId : i.kind))).toEqual(['h1']);
    expect(habits.done).toHaveLength(1);
    expect(habits.offDay.map((i) => i.planId)).toEqual(['h3']);
    expect(periodic.open.map((i) => (i.kind === 'habit' ? i.planId : i.kind))).toEqual(['p1', 'relative']);
  });

  it('leaves an act saved «بلا تذكير» out of both lists: it is never due', () => {
    const habit = (planId: string) => ({ kind: 'habit' as const, planId, required: 1, done: 0, remaining: 1, complete: false });
    const day: WirdDay = { occasions: [], open: [habit('h1'), habit('p1'), habit('p2')], done: [habit('p3')], offDay: [] };
    const { habits, periodic } = splitWirdDay(day, (id) => id.startsWith('p'), (id) => id === 'p2' || id === 'p3');
    expect(habits.open.map((i) => (i.kind === 'habit' ? i.planId : i.kind))).toEqual(['h1']);
    expect(periodic.open.map((i) => (i.kind === 'habit' ? i.planId : i.kind))).toEqual(['p1']);
    expect(periodic.done).toHaveLength(0);
  });
});

describe('«صلاة الجمعة» in «فرائض دورية»', () => {
  const jumua = (title: string, id = 'j1') =>
    createCustomPeriodic({ id, title, rule: { kind: 'weekdays', days: [5] }, slots: ['10:00'], createdOn: '2026-12-01' }, '2026-12-01T08:00:00.000Z');

  it('names the act as the messages do, in both languages', () => {
    expect(JUMUA_TITLES).toContain(ar.practice.fardPeriodic.jumua.title);
    expect(JUMUA_TITLES).toContain(en.practice.fardPeriodic.jumua.title);
  });

  it('finds the member’s live act by either title, and nothing else', () => {
    const arabic = jumua(' صلاة الجمعة ');
    expect(jumuaPlanOf([arabic])).toBe(arabic);
    expect(jumuaPlanOf([jumua('Friday prayer')])?.title).toBe('Friday prayer');
    expect(jumuaPlanOf([jumua('زيارة مريض')])).toBeUndefined();
    expect(jumuaPlanOf([pausePlan(arabic, '2026-12-02')])).toBeUndefined();
  });
});

describe('hasBegunPractice (و34)', () => {
  it('is false for a new member only', () => {
    expect(hasBegunPractice(emptyStore())).toBe(false);
    expect(hasBegunPractice(storeOf(plan('a')))).toBe(true);
  });
  it('stays true after the last habit is deleted', () => {
    expect(hasBegunPractice(deletePlan(storeOf(plan('a')), 'a', T))).toBe(true);
  });
});
