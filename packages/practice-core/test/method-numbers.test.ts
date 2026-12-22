import { afterEach, describe, expect, it } from 'vitest';
import {
  adherenceBand,
  archiveNote,
  graduationReady,
  canIncrease,
  createPlan,
  dayToMakeUp,
  DEFAULT_METHOD_CONFIG,
  defaultMakeUpRule,
  emptyStore,
  habitCompletion,
  habitMilestones,
  isSettledHabit,
  logDone,
  makeUpOffer,
  METHOD_COUNT_RANGES,
  METHOD_SHARE_KEYS,
  milestoneNews,
  addDays,
  parseMethodConfig,
  planCommitment,
  relapseSuggestion,
  setDayState,
  setMethodConfig,
  shareSuggestion,
  status,
  usualDeedDue,
  validateMethodConfig,
  type Plan,
  type RunStatus,
  type Store,
} from '../src/index.js';

/**
 * Owner 2026-12-22: every share and length of time of the method is changed at the admin screen. For each number: the
 * rule as it was before the change, and the same rule after the admin moved it.
 */
const T0 = '2026-10-01T08:00:00.000Z';
const START = '2026-10-01';
const day = (n: number) => addDays(START, n);

const habit = (extra: Partial<Plan> = {}): Plan => ({
  ...createPlan({ id: 'h', deedSlug: 'quran', title: 'h', unit: 'count', amount: 10, activeDaysPerWeek: 7, slots: ['09:00'], createdOn: START }, T0),
  ...extra,
});
/** The first `n` days logged, `skip` days in every ten left out. */
const logged = (n: number, skip = 0, plan = habit()): Plan => {
  let out = plan;
  for (let i = 0; i < n; i++) if (i % 10 >= skip) out = logDone(out, day(i), 10);
  return out;
};
const store = (...plans: Plan[]): Store => ({ ...emptyStore(), plans });

afterEach(() => void setMethodConfig(undefined));

/** What `read` gives with the defaults, then with one number changed. */
function moved<T>(read: () => T, change: Partial<Record<string, number>>): [T, T] {
  setMethodConfig(undefined);
  const before = read();
  setMethodConfig(change);
  return [before, read()];
}

describe('each number is the rule', () => {
  it('making up: the days of a habit the member wrote, and how long a deed stays offered', () => {
    const own = habit({ habitKey: 'custom-habit' });
    expect(moved(() => defaultMakeUpRule(own), { makeUpDays: 3 })).toEqual([
      { kind: 'later', until: { days: 1 } },
      { kind: 'later', until: { days: 3 } },
    ]);
    const missed = logged(5, 0, own);
    const at = () => dayToMakeUp(store(missed), missed, defaultMakeUpRule(own), { date: day(6), time: '09:00' })?.date;
    expect(at()).toBe(day(5));
    // Missed on days 5 and 6, then kept: two in a row, four days ago.
    const twice = [7, 8, 9, 10].reduce((p, n) => logDone(p, day(n), 10), logged(5));
    expect(moved(() => makeUpOffer(store(twice), twice, day(10), { heart: { v: 1 } as never })?.on ?? null, { makeUpOfferDays: 5 })).toEqual([null, day(6)]);
  });

  it('commitment: the days it is counted over, and the share for «عملك المعتاد يُكتب لك»', () => {
    const p = logged(20);
    expect(moved(() => planCommitment(p, day(30)), { commitmentDays: 10 })).toEqual([20 / 30, 0]);
    const s = setDayState(store(logged(29, 3)), day(29), 'travel', day(29), T0);
    expect(moved(() => usualDeedDue(s, day(30)), { usualDeedShare: 0.9 })).toEqual([true, false]);
  });

  it('the words for a month', () => {
    expect(moved(() => adherenceBand(0.8, 90), { excellentShare: 0.9 })).toEqual(['excellent', 'good']);
    expect(moved(() => adherenceBand(0.55, 90), { goodShare: 0.6 })).toEqual(['good', 'gentle']);
    expect(moved(() => adherenceBand(0.42, 30), { earlyGoodShare: 0.45 })).toEqual(['good', 'gentle']);
    expect(moved(() => adherenceBand(0.42, 50), { earlyDays: 40 })).toEqual(['good', 'gentle']);
  });

  it('the archive, the place in the limit, and how long a milestone is news', () => {
    const archived = habit({ pausedOn: day(10) });
    expect(moved(() => archiveNote(archived, day(15)).resetsIfRestoredToday, { archiveResetDays: 7 })).toEqual([true, false]);
    expect(moved(() => isSettledHabit(habit(), day(70)), { habitSettleDays: 60 })).toEqual([false, true]);
    const news = { milestone: { reached: 30, reachedOn: day(30), held: false } } as unknown as RunStatus;
    expect(moved(() => milestoneNews(news, day(40)), { newsDays: 14 })).toEqual([null, 30]);
    expect(moved(() => shareSuggestion(logged(38), day(38))?.key ?? null, { newsDays: 14 })).toEqual([null, 'hardest-passed']);
  });

  it('a step up, the hardest days, a relapse and its smaller amount', () => {
    expect(moved(() => canIncrease(logged(30), day(30)), { holdDays: 40 })).toEqual([true, false]);
    expect(moved(() => canIncrease(logged(30, 2), day(30)), { increaseShare: 0.9 })).toEqual([true, false]);
    expect(moved(() => habitMilestones(logged(30, 4), day(30)).length, { hardestShare: 0.8 })).toEqual([1, 0]);
    expect(moved(() => status(logged(10), day(18)), { relapseDays: 12 })).toEqual(['relapse', 'ok']);
    expect(moved(() => relapseSuggestion(10), { relapseShare: 0.7 })).toEqual([3, 7]);
  });

  it('«راسخة»: its age, its share and the days the share is counted over', () => {
    expect(moved(() => graduationReady(logged(70), day(70)), { graduationDays: 80 })).toEqual([true, false]);
    expect(moved(() => habitCompletion(logged(70), day(70))?.targetDays, { graduationDays: 80 })).toEqual([66, 80]);
    expect(moved(() => graduationReady(logged(70, 2), day(70)), { graduationShare: 0.9 })).toEqual([true, false]);
    // The last ten days empty: 20 of the last 30, none of the last 10.
    expect(moved(() => graduationReady(logged(70), day(79)), { graduationWindowDays: 10 })).toEqual([true, false]);
  });
});

describe('what may be saved', () => {
  it('every number is a share or a count with a range, and its default is allowed', () => {
    const known = ['milestones', ...METHOD_SHARE_KEYS, ...Object.keys(METHOD_COUNT_RANGES)].sort();
    expect(Object.keys(DEFAULT_METHOD_CONFIG).sort()).toEqual(known);
    expect(validateMethodConfig({ ...DEFAULT_METHOD_CONFIG })).toBeNull();
  });

  it('refuses each number outside its range, and shares that cross', () => {
    for (const [key, [min, max]] of Object.entries(METHOD_COUNT_RANGES)) {
      for (const bad of [min - 1, max + 1, 1.5, null]) expect(validateMethodConfig({ ...DEFAULT_METHOD_CONFIG, [key]: bad }), key).toContain(key);
    }
    for (const key of METHOD_SHARE_KEYS) for (const bad of [0, 1, -0.1, '0.5']) expect(validateMethodConfig({ ...DEFAULT_METHOD_CONFIG, [key]: bad }), key).toContain(key);
    expect(validateMethodConfig({ ...DEFAULT_METHOD_CONFIG, goodShare: 0.8 })).toMatch(/goodShare/);
    expect(validateMethodConfig({ ...DEFAULT_METHOD_CONFIG, reduceMin: 0.9 })).toMatch(/reduceMin/);
  });

  it('a row saved before these numbers existed keeps its own and takes the defaults for the rest', () => {
    const old = parseMethodConfig({ graceDays: 5, reduceMin: 0.6, reduceMax: 0.7 });
    expect(old).toMatchObject({ graceDays: 5, reduceMin: 0.6, usualDeedShare: 0.6, habitSettleDays: 90 });
    expect(parseMethodConfig({ goodShare: 0.9 })).toMatchObject({ earlyGoodShare: 0.4, goodShare: 0.5, excellentShare: 0.75 });
  });
});
