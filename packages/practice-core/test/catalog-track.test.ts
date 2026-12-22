import { describe, expect, it } from 'vitest';
import {
  adoptMethodAll,
  anchorLabel,
  anchorRingTime,
  createPlan,
  DEFAULT_NOTIFICATION_PREFS,
  emptyStore,
  isOfferedHabit,
  isOfferedSin,
  isPeriodicPlan,
  isTimeless,
  notificationPlan,
  resolveAnchor,
  sinCountsSlips,
  sinTrackOf,
  startProgram,
  timeQuestionFor,
  upsertPlan,
  type CatalogTrackInfo,
  type Plan,
  type PlanUnit,
  type Store,
} from '../src/index.js';

// Catalog review (owner 2026-12-22): how an item is managed is a catalog field, read the same way everywhere.

const NOW = '2026-12-22T08:00:00.000Z';
const TODAY = '2026-12-22';

function plan(id: string, extra: Partial<Plan> = {}): Plan {
  return {
    ...createPlan({ id, habitKey: id, deedSlug: 'x', title: id, unit: 'times', amount: 1, activeDaysPerWeek: 7, slots: ['10:00'], createdOn: '2026-12-01' }, NOW),
    ...extra,
  };
}

const storeOf = (...plans: Plan[]): Store => plans.reduce((s, p) => upsertPlan(s, p, NOW), emptyStore());

type Habit = { unit: PlanUnit; unitSeconds?: number } & CatalogTrackInfo;

describe('habit tracks', () => {
  it('«بلا وقت» is a state of its own: a counted or heart habit, whatever its time estimate', () => {
    expect(isTimeless({ unit: 'times', track: 'heart' })).toBe(true);
    expect(isTimeless({ unit: 'count', unitSeconds: 600, track: 'counted' })).toBe(true);
    expect(isTimeless({ unit: 'times', unitSeconds: 300, track: 'timed' })).toBe(false);
    expect(isTimeless({ unit: 'times', track: 'timed' })).toBe(false);
    // A catalog served before the field keeps the old reading.
    expect(isTimeless({ unit: 'times' })).toBe(true);
    expect(isTimeless({ unit: 'minutes' })).toBe(false);
  });

  it('a chapter is never offered; a generated habit with a time is tied to a prayer', () => {
    expect(isOfferedHabit({ track: 'chapter' })).toBe(false);
    expect(isOfferedHabit({ track: 'heart' })).toBe(true);
    expect(isOfferedHabit({})).toBe(true);
    expect(timeQuestionFor({ generic: true, track: 'timed' })).toBe('afterPrayer');
    expect(timeQuestionFor({ generic: true, track: 'counted' })).toBe('reminder');
    expect(timeQuestionFor({ kind: 'periodic' })).toBe('reminder');
  });

  it('«قبل الفجر»: a habit reminded before its prayer rings 15 minutes before the adhan', () => {
    expect(anchorLabel('after-fajr', 'ar', true)).toBe('قبل الفجر');
    expect(anchorLabel('after-fajr', 'ar')).toBe('بعد الفجر');
    expect(anchorLabel('before-sleep', 'ar', true)).toBe('قبل النوم');
    // The default fajr is 05:00: after it is 05:20, before it 04:45.
    expect(resolveAnchor('after-fajr')).toBe('05:20');
    expect(anchorRingTime('after-fajr', undefined, true)).toBe('04:45');
    expect(anchorRingTime('after-fajr', undefined)).toBe('05:20');
  });
});

describe('reminders by track', () => {
  const habits: Record<string, Habit> = {
    ikhlas: { unit: 'times', track: 'heart' },
    jamaah: { unit: 'count', track: 'timed', beforePrayer: true },
    duha: { unit: 'times', track: 'timed' },
    kahf: { unit: 'times', track: 'periodic' },
  };
  const run = (store: Store) =>
    notificationPlan({
      store,
      prefs: DEFAULT_NOTIFICATION_PREFS,
      today: TODAY,
      now: '00:30',
      days: 1,
      habitOf: (p) => habits[p.habitKey ?? ''],
    }).filter((n) => n.kind === 'habit');

  it('a heart habit rings once, at the evening time, not at the 10:00 an older build stored', () => {
    expect(run(storeOf(plan('ikhlas'))).map((n) => n.time)).toEqual([DEFAULT_NOTIFICATION_PREFS.eveningTime]);
  });

  it('صلاة الجماعة rings before each prayer it is tied to; a timed habit keeps its own hours', () => {
    const jamaah = plan('jamaah', { unit: 'count', amount: 2, slots: ['05:20', '12:35'], slotAnchors: ['after-fajr', 'after-dhuhr'] });
    expect(run(storeOf(jamaah)).map((n) => n.time)).toEqual(['04:45', '12:00']);
    expect(run(storeOf(plan('duha'))).map((n) => n.time)).toEqual(['10:00']);
  });

  it('«الدوري» is the catalog template, not a habit kept on some days', () => {
    const someDays = plan('duha', { rule: { kind: 'weekdays', days: [0, 2, 4] } });
    const isPeriodicAct = (p: Plan) => habits[p.habitKey ?? '']?.track === 'periodic';
    expect(isPeriodicPlan(someDays, { isPeriodicAct })).toBe(false);
    expect(isPeriodicPlan(plan('kahf'), { isPeriodicAct })).toBe(true);
    // A client without the catalog still reads the rule.
    expect(isPeriodicPlan(someDays)).toBe(true);
  });
});

describe('sin tracks', () => {
  const tracks = { daily: ['ghibah'], repentance: ['sariqa'], knowledge: ['shirk'], addiction: ['khamr'] };

  it('belief and addiction are not offered; a repentance program keeps no count', () => {
    expect(sinTrackOf(tracks, 'shirk')).toBe('knowledge');
    expect(sinTrackOf(tracks, 'intihar')).toBeUndefined();
    expect(['ghibah', 'sariqa', 'shirk', 'khamr', 'intihar'].filter((s) => isOfferedSin(sinTrackOf(tracks, s)))).toEqual(['ghibah', 'sariqa', 'intihar']);
    expect(sinCountsSlips('daily')).toBe(true);
    expect(sinCountsSlips('heart')).toBe(true);
    expect(sinCountsSlips('repentance')).toBe(false);
    expect(sinCountsSlips('duty')).toBe(false);
    expect(sinCountsSlips(undefined)).toBe(true);
  });

  it('only a counted sin takes the method of slips', () => {
    const start = (sinSlug: string) => startProgram({ sinSlug, category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: '2026-12-01' }, NOW);
    const store = { ...emptyStore(), programs: [start('ghibah'), start('sariqa')] };
    const out = adoptMethodAll(store, TODAY, { countsSlips: (p) => sinCountsSlips(sinTrackOf(tracks, p.sinSlug)) });
    expect(out.programs.map((p) => p.method !== undefined)).toEqual([true, false]);
  });
});
