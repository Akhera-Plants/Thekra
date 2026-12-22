/**
 * «حقوق العباد» (owner, 2026-12-22): never measured by a number. A day is clear or it happened, what follows it is giving
 * the owner of the right what the member can, and no target, rate, streak, milestone or average holds it.
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  adoptMethodAll,
  annotateCheckIn,
  applyServerChanges,
  archivePlan,
  checkIn,
  clearSlips,
  commitmentRates,
  createPlan,
  currentStreak,
  daySummary,
  dayLogState,
  dayToMakeUp,
  DEFAULT_NOTIFICATION_PREFS,
  emptyStore,
  gardenBeds,
  graduationReady,
  habitCompletion,
  habitMilestones,
  habitStreak,
  isPeopleRight,
  limits,
  localChanges,
  logDone,
  logSlips,
  longestStreak,
  madeUpOn,
  makeUpOffer,
  markMadeUp,
  markReturned,
  markRightGiven,
  methodDay,
  monthSummary,
  newMethod,
  notificationPlan,
  parseStore,
  pausePlan,
  PEOPLE_RIGHT_DEEDS,
  peopleRightDay,
  planCommitment,
  presence,
  programCounters,
  programRunStatus,
  relapseChoices,
  restorePlanInStore,
  returnOffer,
  reviewHabits,
  RIGHT_GIVEN,
  rightToGive,
  runStatus,
  serializeStore,
  setMethodConfig,
  setStep,
  shareSuggestion,
  shownDayState,
  startProgram,
  stepRange,
  stepStatus,
  unloggedDays,
  unmarkMadeUp,
  validatePlan,
  validateProgram,
  weekStrip,
  weekSummary,
  type LocalDate,
  type MakeUpRule,
  type Plan,
  type SinCategory,
  type SinReturns,
  type Store,
} from '../src/index.js';

const at = (h: number) => `2026-12-22T${String(h).padStart(2, '0')}:00:00.000Z`;
const NOW = at(8);
const TODAY = '2026-12-22';
const YESTERDAY = '2026-12-21';
const START = '2026-12-01';
const store = (...plans: Plan[]): Store => ({ ...emptyStore(), plans });

function sin(id: string, deedSlug: string, extra: { target?: number; createdOn?: LocalDate } = {}): Plan {
  const createdOn = extra.createdOn ?? START;
  return createPlan(
    { id, deedSlug, title: id, unit: 'slips', amount: 1, activeDaysPerWeek: 7, slots: ['21:00'], createdOn, method: newMethod(createdOn, { target: extra.target ?? 0 }) },
    NOW,
  );
}
const right = (extra: Parameters<typeof sin>[2] = {}) => sin('r', 'hifz-al-lisan', extra);
const worship = (id = 'q') =>
  createPlan({ id, deedSlug: 'quran', title: id, unit: 'count', amount: 4, activeDaysPerWeek: 7, slots: ['09:00'], createdOn: START }, NOW);

/** Days `from`…`to` of December, entered with `slips`. */
const enter = (plan: Plan, from: number, to: number, slips: number) => {
  let out = plan;
  for (let d = from; d <= to; d++) {
    const date = `2026-12-${String(d).padStart(2, '0')}`;
    out = logSlips(out, date, slips, date, NOW);
  }
  return out;
};

afterEach(() => setMethodConfig(undefined));

describe('which habit concerns people\'s rights', () => {
  it('is read from the deed of a slips plan, or from the category of a program', () => {
    for (const slug of PEOPLE_RIGHT_DEEDS) expect(isPeopleRight(sin('s', slug)), slug).toBe(true);
    expect(isPeopleRight(sin('s', 'sidq'))).toBe(false);
    expect(isPeopleRight({ ...worship(), deedSlug: 'adl' })).toBe(false);
    const program = (category: SinCategory) => startProgram({ sinSlug: 'x', category, hardToLeaveAtOnce: false, startedOn: START }, NOW);
    expect(isPeopleRight(program('haqq_ibad'))).toBe(true);
    expect(isPeopleRight(program('haqq_allah'))).toBe(false);
  });
});

describe('its day: it happened, or it did not', () => {
  it('keeps one slip whatever number is given, and never judges it by a target', () => {
    const p = logSlips(right({ target: 3 }), TODAY, 2, TODAY, NOW);
    expect(p.slips?.[TODAY]).toBe(1);
    expect(p.log[TODAY]).toBe(0);
    expect(peopleRightDay(p, TODAY)).toBe('happened');
    expect(dayLogState(store(p), p, TODAY, TODAY)).toBe('markedNotDone');
    const clear = logSlips(p, TODAY, 0, TODAY, at(9));
    expect(peopleRightDay(clear, TODAY)).toBe('clear');
    expect(dayLogState(store(clear), clear, TODAY, TODAY)).toBe('done');
    expect(peopleRightDay(clearSlips(clear, TODAY, at(10)), TODAY)).toBe(null);
  });

  it('a plan from before, with a target and counts, stays valid and its numbers are not read', () => {
    const old: Plan = {
      ...right({ target: 3 }),
      method: { ...newMethod(START, { current: 6, target: 3 }) },
      log: { [YESTERDAY]: 1, [TODAY]: 1 },
      slips: { [YESTERDAY]: 2, [TODAY]: 0 },
      logCorrectedAt: { [YESTERDAY]: NOW, [TODAY]: NOW },
    };
    expect(validatePlan(old)).toBe(null);
    const kept = parseStore(serializeStore(store(old))).plans[0] as Plan;
    expect(kept.slips).toEqual(old.slips);
    expect(peopleRightDay(kept, YESTERDAY)).toBe('happened');
    expect(methodDay(store(kept), kept, YESTERDAY, TODAY)).toBe('slip');
    expect(dayLogState(store(kept), kept, YESTERDAY, TODAY)).toBe('markedNotDone');
    expect(peopleRightDay(kept, TODAY)).toBe('clear');
    const given = markRightGiven(kept, YESTERDAY, { on: TODAY, today: TODAY }, at(9));
    expect(given.slips?.[YESTERDAY]).toBe(2);
    expect(madeUpOn(given, YESTERDAY)).toEqual({ on: TODAY, by: RIGHT_GIVEN });
    expect(validatePlan(given)).toBe(null);
  });

  it('is still asked for when not entered: the unlogged day and the evening reminder', () => {
    const p = right();
    expect(unloggedDays(store(p), TODAY).some((d) => d.date === YESTERDAY)).toBe(true);
    const evening = (plan: Plan) =>
      notificationPlan({ store: store(plan), prefs: { ...DEFAULT_NOTIFICATION_PREFS, eveningNudge: true, unloggedReminder: false }, today: TODAY, now: '08:00', days: 1 }).filter((e) => e.kind === 'evening');
    expect(evening(p)).toHaveLength(1);
    expect(evening(logSlips(p, TODAY, 1, TODAY, NOW))).toEqual([]);
  });
});

describe('«أدّيت ما استطعت من حقه»', () => {
  const RETURN: MakeUpRule = { kind: 'substitute', substitutes: ['deed-tawba'] };
  const happened = logSlips(right(), YESTERDAY, 1, TODAY, NOW);

  it('follows the day and does not erase it', () => {
    expect(rightToGive(happened, TODAY)).toBe(YESTERDAY);
    const given = markRightGiven(happened, YESTERDAY, { on: TODAY, today: TODAY }, at(9));
    expect(given.slips?.[YESTERDAY]).toBe(1);
    expect(given.log[YESTERDAY]).toBe(0);
    expect(peopleRightDay(given, YESTERDAY)).toBe('happened');
    expect(rightToGive(given, TODAY)).toBe(null);
    expect(validatePlan(given)).toBe(null);
    // Saying again that it happened leaves the mark; taking it back asks again.
    expect(logSlips(given, YESTERDAY, 1, TODAY, at(10))).toBe(given);
    expect(rightToGive(unmarkMadeUp(given, YESTERDAY, at(10)), TODAY)).toBe(YESTERDAY);
  });

  it('is the only answer: no deed is offered or taken in its place, and the day is not made up', () => {
    expect(dayToMakeUp(store(happened), happened, RETURN, { date: TODAY, time: '09:00' })).toBe(null);
    expect(() => markReturned(happened, YESTERDAY, { on: TODAY, by: 'deed-tawba', today: TODAY }, at(9))).toThrow(RangeError);
    expect(() => markMadeUp(store(happened), happened, YESTERDAY, { on: TODAY, today: TODAY }, at(9))).toThrow(RangeError);
    const lie = logSlips(sin('l', 'sidq'), YESTERDAY, 1, TODAY, NOW);
    expect(() => markRightGiven(lie, YESTERDAY, { on: TODAY, today: TODAY }, at(9))).toThrow(RangeError);
    expect(rightToGive(lie, TODAY)).toBe(null);
  });

  it('needs a day it happened on, asks inside the days that can be entered, and may be marked later', () => {
    expect(() => markRightGiven(logSlips(right(), TODAY, 0, TODAY, NOW), TODAY, { on: TODAY, today: TODAY }, at(9))).toThrow(RangeError);
    const old = enter(right(), 5, 5, 1);
    expect(rightToGive(old, TODAY)).toBe(null);
    expect(madeUpOn(markRightGiven(old, '2026-12-05', { on: TODAY, today: TODAY }, at(9)), '2026-12-05')?.by).toBe(RIGHT_GIVEN);
    expect(rightToGive(pausePlan(happened, TODAY, NOW), TODAY)).toBe(null);
  });

  it('reaches the other device', () => {
    const given = markRightGiven(happened, YESTERDAY, { on: TODAY, today: TODAY }, at(9));
    const c = localChanges(store(given), { includeAcked: true });
    const other = applyServerChanges(emptyStore(), { serverTime: at(10), settings: null, plans: c.plans, logs: c.logs, relatives: [], contacts: [] });
    expect(other.plans[0]?.slips?.[YESTERDAY]).toBe(1);
    expect(madeUpOn(other.plans[0] as Plan, YESTERDAY)).toEqual({ on: TODAY, by: RIGHT_GIVEN });
  });
});

describe('no number is given for it', () => {
  const p = enter(right(), 1, 22, 0);

  it('has no run, rate, completion, milestone, streak or graduation', () => {
    const s = store(p);
    expect(runStatus(s, p, TODAY)).toBe(null);
    expect(planCommitment(p, TODAY)).toBe(null);
    expect(habitCompletion(p, TODAY)).toBe(null);
    expect(habitMilestones(p, TODAY)).toEqual([]);
    expect(shareSuggestion(p, TODAY)).toBe(null);
    expect(habitStreak(s, p, TODAY)).toBe(null);
    expect(graduationReady(p, '2027-12-22')).toBe(false);
    // The same days of another sin do count.
    const lie = enter(sin('l', 'sidq'), 1, 22, 0);
    expect(runStatus(store(lie), lie, TODAY)?.performed).toBe(22);
    expect(habitStreak(store(lie), lie, TODAY)).toBe(22);
  });

  it('enters no average, streak or summary, whether it was clear or happened', () => {
    let q = worship();
    for (let d = 1; d <= 22; d++) q = logDone(q, `2026-12-${String(d).padStart(2, '0')}`, 4);
    const alone = store(q);
    for (const other of [p, enter(right(), 1, 22, 1), right()]) {
      const both = store(q, other);
      expect(currentStreak(both, TODAY)).toBe(currentStreak(alone, TODAY));
      expect(longestStreak(both, TODAY)).toBe(longestStreak(alone, TODAY));
      expect(commitmentRates(both, TODAY)).toEqual(commitmentRates(alone, TODAY));
      expect(monthSummary(both, TODAY)).toEqual(monthSummary(alone, TODAY));
      expect(presence(both, START, TODAY)).toEqual(presence(alone, START, TODAY));
      expect(weekStrip(both, TODAY, TODAY)).toEqual(weekStrip(alone, TODAY, TODAY));
      expect(weekSummary(both, TODAY, TODAY)).toEqual(weekSummary(alone, TODAY, TODAY));
      expect(daySummary(both, TODAY)).toEqual(daySummary(alone, TODAY));
      expect(makeUpOffer(both, other, TODAY)).toBe(null);
    }
    expect(currentStreak(store(p), TODAY)).toBe(0);
    expect(monthSummary(store(p), TODAY)).toEqual({ presentDays: 0, adherence: null, band: null });
  });

  it('its garden row has no count, and restoring it from the archive opens no run', () => {
    const [bed] = gardenBeds(store(p), START, TODAY, TODAY);
    expect(bed).toMatchObject({ kind: 'habit', planId: 'r' });
    expect(bed).not.toHaveProperty('run');
    const archived = archivePlan(store(p), 'r', TODAY, NOW);
    const back = restorePlanInStore(archived, 'r', '2027-06-01', '2027-06-01T08:00:00.000Z').store.plans[0] as Plan;
    expect(back.method?.runs).toBeUndefined();
  });

  it('holds a place that its age frees, and the fourth place looks at the other sins', () => {
    const reached = (id: string) => enter(sin(id, 'sidq', { createdOn: '2026-11-01' }), 1, 22, 0);
    const kept = (id: string) => {
      let out = reached(id);
      for (let d = 1; d <= 30; d++) {
        const date = `2026-11-${String(d).padStart(2, '0')}`;
        out = logSlips(out, date, 0, date, NOW);
      }
      return out;
    };
    const s = store(kept('a'), kept('b'), right());
    expect(limits(s, TODAY).sin).toMatchObject({ count: 3, max: 4, full: false });
    expect(limits(store(sin('a', 'sidq'), kept('b'), right()), TODAY).sin.max).toBe(3);
    // Nothing measured: nothing raises the limit.
    expect(limits(store(right(), { ...right(), id: 'r2' }, { ...right(), id: 'r3' }), TODAY).sin).toMatchObject({ max: 3, full: true });
    expect(limits(store({ ...right(), createdOn: '2025-01-01' }), TODAY).sin.count).toBe(0);
  });
});

describe('no middle step', () => {
  it('is offered or taken, and one stored before is not read', () => {
    const old = { ...right({ target: 3 }), method: { ...newMethod(START, { current: 6, target: 3 }), stepUntil: TODAY } };
    expect(validatePlan(old)).toBe(null);
    expect(stepRange(old)).toBe(null);
    expect(stepStatus(old, TODAY)).toBe(null);
    expect(relapseChoices(old)).toEqual([]);
    expect(() => setStep(old, 2, TODAY, undefined, NOW)).toThrow(RangeError);
    expect(startProgram({ sinSlug: 'ghibah', category: 'haqq_ibad', hardToLeaveAtOnce: true, startedOn: START }, NOW).path).toBe('cut');
  });
});

describe('a private program', () => {
  const program = () => startProgram({ sinSlug: 'ghibah', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: START }, NOW);

  it('takes no method and gives no count; a method stored before is not read', () => {
    const adopted = adoptMethodAll({ ...emptyStore(), programs: [program()] }, TODAY).programs[0];
    expect(adopted).not.toHaveProperty('method');
    const old = { ...program(), method: { from: START, runFrom: START } };
    expect(validateProgram(old)).toBe(null);
    expect(programRunStatus(old, TODAY)).toBe(null);
    expect(programCounters(old, TODAY)).toBe(null);
    const [bed] = gardenBeds({ ...emptyStore(), programs: [checkIn(old, TODAY, 'held', undefined, NOW)] }, START, TODAY, TODAY);
    expect(bed).toMatchObject({ kind: 'program', flowers: [TODAY] });
    expect(bed).not.toHaveProperty('run');
  });

  it('keeps «أدّيت ما استطعت من حقه» inside the vault, and offers no deed', () => {
    const fell = checkIn(program(), TODAY, 'fell_repented', undefined, NOW);
    const given = annotateCheckIn(fell, TODAY, { returned: { on: TODAY, by: RIGHT_GIVEN } }, at(9));
    expect(validateProgram(given)).toBe(null);
    expect(given.checkIns[0]).toMatchObject({ value: 'fell_repented', returned: { on: TODAY, by: RIGHT_GIVEN } });
    expect(JSON.stringify(localChanges({ ...emptyStore(), programs: [given] }))).not.toContain(RIGHT_GIVEN);
    const returns: SinReturns = { lineAr: 'x', lineEn: 'x', choices: ['deed-tawba'], sins: { ghibah: { suggested: 'smile' } } };
    expect(returnOffer(returns, given)).toBe(null);
    expect(returnOffer(returns, { sinSlug: 'ghibah', category: 'haqq_allah' })?.choices).toEqual(['smile', 'deed-tawba']);
  });
});

describe('what was saved or left open before', () => {
  const right = createPlan({ id: 'r', deedSlug: 'hifz-al-lisan', title: 'r', unit: 'slips', amount: 1, method: newMethod('2026-12-01', { current: 1, target: 0 }), activeDaysPerWeek: 7, slots: ['21:00'], createdOn: '2026-12-01' });
  const wird = createPlan({ id: 'w', deedSlug: 'quran', title: 'w', unit: 'count', amount: 1, activeDaysPerWeek: 7, slots: ['21:00'], createdOn: '2026-12-01' });

  it('a review saved with a count shows none for it', () => {
    const saved = { steady: [], weak: [{ planId: 'r', title: 'r', missed: 3 }, { planId: 'w', title: 'w', missed: 2 }] };
    expect(reviewHabits(saved, [right, wird]).weak.map((x) => x.planId)).toEqual(['w']);
  });

  it('an unanswered day is not shown as missed', () => {
    expect(['ask', 'notDone', 'markedNotDone', 'done'].map((s) => shownDayState(right, s as never))).toEqual(['open', 'open', 'markedNotDone', 'done']);
    expect(shownDayState(wird, 'notDone')).toBe('notDone');
  });
});
