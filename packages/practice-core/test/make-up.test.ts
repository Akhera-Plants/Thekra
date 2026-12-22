import { afterEach, describe, expect, it } from 'vitest';
import {
  adherence,
  annotateCheckIn,
  answerDidNot,
  applyServerChanges,
  checkIn,
  correctLog,
  createPlan,
  currentStreak,
  dayDetails,
  dayToMakeUp,
  defaultMakeUpRule,
  deletePlan,
  emptyStore,
  habitStreak,
  isDayEditable,
  localChanges,
  logDone,
  logForDay,
  logSlips,
  madeUpOn,
  makeUpWindow,
  markMadeUp,
  markReturned,
  mergeLogEntry,
  mergePrograms,
  methodDay,
  newMethod,
  parseStore,
  pausePlan,
  setDayState,
  setMethodConfig,
  startProgram,
  unmarkMadeUp,
  updatePlan,
  upsertPlan,
  validateMakeUpRule,
  validatePlan,
  validateProgram,
  type LocalMoment,
  type MakeUpRule,
  type Plan,
  type Store,
} from '../src/index.js';

afterEach(() => void setMethodConfig(undefined));

const T0 = '2026-12-01T08:00:00.000Z';
const at = (n: number) => `2026-12-22T${String(n).padStart(2, '0')}:00:00.000Z`;
const TODAY = '2026-12-22'; // a Tuesday
const YESTERDAY = '2026-12-21';
const now = (time: string, date = TODAY): LocalMoment => ({ date, time });

const habit = (id: string, extra: Partial<Plan> = {}): Plan => ({
  ...createPlan({ id, deedSlug: 'quran', title: id, unit: 'count', amount: 4, activeDaysPerWeek: 7, slots: ['09:00'], createdOn: '2026-12-01' }, T0),
  ...extra,
});
const upTo = (p: Plan, last: string) => {
  let out = p;
  for (let d = 1; d <= Number(last.slice(8)); d++) out = logDone(out, `2026-12-${String(d).padStart(2, '0')}`, 4);
  return out;
};
const store = (...plans: Plan[]): Store => plans.reduce((s, p) => upsertPlan(s, p, T0), emptyStore());

const TOMORROW: MakeUpRule = { kind: 'later', until: { days: 1 } };
const NIGHT: MakeUpRule = { kind: 'later', until: { event: 'next-dhuhr' } };
const DUHA: MakeUpRule = { kind: 'later', from: { event: 'dhuhr' }, until: { event: 'asr' } };
const WITR: MakeUpRule = { kind: 'later', from: { event: 'next-sunrise', minutes: 15 }, until: { event: 'next-dhuhr' } };
const RETURN: MakeUpRule = { kind: 'substitute', substitutes: ['deed-tawba', 'sadaqah-weekly'] };
const times = { fajr: '06:00', dhuhr: '12:30', asr: '15:00', maghrib: '17:20', isha: '18:45' };
const prayerTimesOn = () => times;

describe('the time each habit may be made up in', () => {
  const p = habit('q');

  it('follows the rule, not one noon for all', () => {
    expect(makeUpWindow(TOMORROW, p, YESTERDAY)).toEqual({ from: { date: TODAY, time: '00:00' }, until: { date: '2026-12-23', time: '00:00' }, lastDay: TODAY });
    expect(makeUpWindow(NIGHT, p, YESTERDAY, { prayerTimesOn }).until).toEqual({ date: TODAY, time: '12:30' });
    expect(makeUpWindow({ kind: 'later', until: { event: 'next-fajr' } }, p, YESTERDAY, { prayerTimesOn }).until).toEqual({ date: TODAY, time: '06:00' });
    expect(makeUpWindow(DUHA, p, TODAY, { prayerTimesOn })).toEqual({ from: { date: TODAY, time: '12:30' }, until: { date: TODAY, time: '15:00' }, lastDay: TODAY });
    // Sunrise is fajr + 100 minutes when the day does not say it.
    expect(makeUpWindow(WITR, p, YESTERDAY, { prayerTimesOn }).from).toEqual({ date: TODAY, time: '07:55' });
  });

  it('reads the week, the Hijri month and the next time the habit is due', () => {
    // The week starts on Friday by default: this one ends on Thursday 24.
    expect(makeUpWindow({ kind: 'later', until: { event: 'week-end' } }, p, YESTERDAY).lastDay).toBe('2026-12-24');
    expect(makeUpWindow({ kind: 'later', until: { event: 'week-end' } }, p, '2026-12-24').lastDay).toBe('2026-12-24');
    // 13 Rajab 1448 is 2026-12-22; the month ends on 2027-01-08.
    expect(makeUpWindow({ kind: 'later', until: { event: 'hijri-month-end' } }, p, TODAY).lastDay).toBe('2027-01-08');
    const friday = habit('f', { rule: { kind: 'weekdays', days: [5] }, activeDaysPerWeek: 1 });
    expect(makeUpWindow({ kind: 'later', until: { event: 'before-next-due' } }, friday, '2026-12-18').lastDay).toBe('2026-12-24');
    expect(makeUpWindow({ kind: 'later', until: { event: 'before-next-due' } }, p, YESTERDAY).lastDay).toBe(TODAY);
  });

  it('a habit the member wrote has the next day; his periodic act, up to its next time', () => {
    expect(defaultMakeUpRule(habit('c', { habitKey: 'custom-habit' }))).toEqual(TOMORROW);
    expect(defaultMakeUpRule(habit('c', { habitKey: 'custom-periodic' }))).toEqual({ kind: 'later', until: { event: 'before-next-due' } });
  });

  it('refuses a rule that is not one', () => {
    for (const ok of [TOMORROW, NIGHT, DUHA, WITR, RETURN]) expect(validateMakeUpRule(ok)).toBe(null);
    for (const bad of [null, {}, { kind: 'later' }, { kind: 'later', until: { event: 'noon' } }, { kind: 'later', until: { days: 0 } }, { kind: 'substitute', substitutes: [] }, { kind: 'later', from: { event: 'fajr' }, until: { days: 1 } }]) {
      expect(validateMakeUpRule(bad)).toBeTypeOf('string');
    }
  });
});

describe('what is offered', () => {
  const missed = upTo(habit('q'), '2026-12-20');

  it('offers the act itself inside its time, and after it only entering that it was done', () => {
    expect(dayToMakeUp(store(missed), missed, NIGHT, now('09:00'), { prayerTimesOn })).toMatchObject({ kind: 'later', date: YESTERDAY, isOpen: true });
    expect(dayToMakeUp(store(missed), missed, NIGHT, now('12:30'), { prayerTimesOn })).toMatchObject({ date: YESTERDAY, isOpen: false });
    expect(dayToMakeUp(store(missed), missed, WITR, now('07:00'), { prayerTimesOn })).toBe(null);
    expect(dayToMakeUp(store(missed), missed, WITR, now('08:00'), { prayerTimesOn })).toMatchObject({ isOpen: true });
  });

  it('offers Duha on its own day once dhuhr is in, up to asr', () => {
    expect(dayToMakeUp(store(missed), missed, DUHA, now('12:00'), { prayerTimesOn })?.date).not.toBe(TODAY);
    expect(dayToMakeUp(store(missed), missed, DUHA, now('13:00'), { prayerTimesOn })).toMatchObject({ date: TODAY, isOpen: true });
  });

  it('never piles days up: only the last day the habit was asked for', () => {
    const two = upTo(habit('q'), '2026-12-19');
    expect(dayToMakeUp(store(two), two, TOMORROW, now('09:00'))?.date).toBe(YESTERDAY);
    const doneYesterday = logDone(two, YESTERDAY, 4);
    expect(dayToMakeUp(store(doneYesterday), doneYesterday, { kind: 'later', until: { days: 7 } }, now('09:00'))).toBe(null);
  });

  it('reads the last asked day of a habit that is not daily', () => {
    const friday = habit('f', { rule: { kind: 'weekdays', days: [5] }, activeDaysPerWeek: 1 });
    expect(dayToMakeUp(store(friday), friday, { kind: 'later', until: { event: 'before-next-due' } }, now('09:00'))).toMatchObject({ date: '2026-12-18', isOpen: true });
  });

  it('offers nothing for an excused day, a paused habit or a kept day', () => {
    const excused = setDayState(store(missed), YESTERDAY, 'sick', TODAY, at(9));
    expect(dayToMakeUp(excused, missed, TOMORROW, now('09:00'))).toBe(null);
    const paused = pausePlan(missed, YESTERDAY, at(9));
    expect(dayToMakeUp(store(paused), paused, TOMORROW, now('09:00'))).toBe(null);
    expect(dayToMakeUp(store(upTo(habit('q'), YESTERDAY)), upTo(habit('q'), YESTERDAY), TOMORROW, now('09:00'))).toBe(null);
  });

  it('three fasts of one month are three days, each with a fast of its own', () => {
    const bid = habit('b', { deedSlug: 'siyam', unit: 'times', amount: 1, rule: { kind: 'hijriMonthDays', days: [13, 14, 15] }, createdOn: '2026-12-01' });
    const rule: MakeUpRule = { kind: 'later', until: { event: 'hijri-month-end' } };
    const later = '2026-12-28';
    expect(dayToMakeUp(store(bid), bid, rule, now('09:00', later))?.date).toBe('2026-12-24');
    const one = markMadeUp(store(bid), bid, '2026-12-24', { on: later, today: later }, at(9));
    expect(dayToMakeUp(store(one), one, rule, now('09:00', later))?.date).toBe('2026-12-23');
    expect(() => markMadeUp(store(one), one, '2026-12-23', { on: later, today: later }, at(10))).toThrow(/already counts/);
  });

  it('no fast makes up a day on a day whose fast is forbidden', () => {
    const fast = habit('m', { deedSlug: 'siyam', unit: 'times', amount: 1, createdOn: '2027-03-01' });
    expect(() => markMadeUp(store(fast), fast, '2027-03-08', { on: '2027-03-09', today: '2027-03-09' }, at(9))).toThrow(/not fasted/);
  });
});

describe('done later: the day is kept', () => {
  it('counts for the streak, the record and the method, and keeps the day it was done on', () => {
    const p = upTo(habit('q', { method: newMethod('2026-12-01'), minimum: 2 }), '2026-12-20');
    const made = markMadeUp(store(p), p, YESTERDAY, { on: TODAY, today: TODAY }, at(9));
    expect(validatePlan(made)).toBe(null);
    expect(made.log[YESTERDAY]).toBe(4);
    expect(madeUpOn(made, YESTERDAY)).toEqual({ on: TODAY });
    expect(methodDay(store(made), made, YESTERDAY, TODAY)).toBe('kept');
    expect(currentStreak(store(made), TODAY)).toBe(21);
    expect(dayDetails(store(made), YESTERDAY, TODAY).habits[0]).toMatchObject({ state: 'done', madeUp: { on: TODAY } });
  });

  it('entering late what was done on its day is no make-up', () => {
    const p = upTo(habit('q'), '2026-12-20');
    expect(madeUpOn(logForDay(p, YESTERDAY, 4, TODAY, at(9)), YESTERDAY)).toBe(null);
  });

  it('accepts less than the day asked, never a future day', () => {
    const p = habit('q');
    expect(markMadeUp(store(p), p, YESTERDAY, { on: TODAY, today: TODAY, amount: 1 }, at(9)).log[YESTERDAY]).toBe(1);
    expect(() => markMadeUp(store(p), p, YESTERDAY, { on: '2026-12-23', today: TODAY }, at(9))).toThrow(RangeError);
    expect(() => markMadeUp(store(p), p, YESTERDAY, { on: '2026-12-20', today: TODAY }, at(9))).toThrow(RangeError);
  });
});

describe('a return: the day stays a slip', () => {
  it('repairs nothing and shows in the record', () => {
    const p = answerDidNot(upTo(habit('q', { method: newMethod('2026-12-01'), minimum: 2 }), '2026-12-20'), YESTERDAY, TODAY, at(8));
    const back = markReturned(p, YESTERDAY, { on: TODAY, by: 'deed-tawba', today: TODAY }, at(9));
    expect(validatePlan(back)).toBe(null);
    expect(methodDay(store(back), back, YESTERDAY, TODAY)).toBe('slip');
    expect(currentStreak(store(back), TODAY)).toBe(0);
    expect(habitStreak(store(back), back, TODAY)).toBe(0);
    expect(adherence(back, '2026-12-01', TODAY)).toBe(adherence(p, '2026-12-01', TODAY));
    expect(dayDetails(store(back), YESTERDAY, TODAY).habits[0]).toMatchObject({ state: 'markedNotDone', madeUp: { on: TODAY, by: 'deed-tawba' } });
    expect(dayToMakeUp(store(back), back, RETURN, now('09:00'))).toBe(null);
  });

  it('a slip of a sin is answered on its own day, and keeps its count', () => {
    const sin = (): Plan => ({ ...createPlan({ id: 's', deedSlug: 'sidq', title: 's', unit: 'slips', amount: 1, activeDaysPerWeek: 7, slots: ['21:00'], createdOn: '2026-12-01', method: newMethod('2026-12-01', { current: 4, target: 0 }) }, T0) });
    const slipped = logSlips(sin(), TODAY, 2, TODAY, at(8));
    expect(dayToMakeUp(store(slipped), slipped, RETURN, now('20:00'))).toEqual({ kind: 'substitute', date: TODAY, substitutes: ['deed-tawba', 'sadaqah-weekly'] });
    const back = markReturned(slipped, TODAY, { on: TODAY, by: 'sadaqah-weekly', today: TODAY }, at(9));
    expect(back.slips?.[TODAY]).toBe(2);
    expect(back.log[TODAY]).toBe(0);
    expect(() => markMadeUp(store(back), back, TODAY, { on: TODAY, today: TODAY }, at(10))).toThrow(RangeError);
    const clean = logSlips(sin(), TODAY, 0, TODAY, at(8));
    expect(dayToMakeUp(store(clean), clean, RETURN, now('20:00'))).toBe(null);
    expect(() => markReturned(clean, TODAY, { on: TODAY, by: 'sadaqah-weekly', today: TODAY }, at(9))).toThrow(RangeError);
  });

  it('goes with the old answer when the day is answered again, and can be taken back', () => {
    const back = markReturned(habit('q'), YESTERDAY, { on: TODAY, by: 'deed-tawba', today: TODAY }, at(9));
    expect(madeUpOn(logDone(back, YESTERDAY, 4), YESTERDAY)).toBe(null);
    expect(correctLog(back, YESTERDAY, 4, at(10))).not.toHaveProperty('madeUp');
    // A day reopened by a time zone: the amount and the return never travel together (the server refuses the pair).
    expect(logDone(back, YESTERDAY, 4)).not.toHaveProperty('madeUp');
    const held = { ...back, log: { ...back.log, [YESTERDAY]: 4 } };
    expect(localChanges(store(held)).logs.find((l) => l.date === YESTERDAY)).toMatchObject({ amount: 4, madeUp: null });
    expect(madeUpOn(unmarkMadeUp(back, YESTERDAY, at(10)), YESTERDAY)).toBe(null);
  });

  it('a fall in a private program keeps its return in the vault data', () => {
    const p = checkIn(startProgram({ sinSlug: 'ghibah', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: '2026-12-01' }, T0), TODAY, 'fell_repented', undefined, at(8));
    const back = annotateCheckIn(p, TODAY, { returned: { on: TODAY, by: 'smile' } }, at(9));
    expect(validateProgram(back)).toBe(null);
    expect(back.checkIns[0]).toMatchObject({ goodDeed: true, returned: { on: TODAY, by: 'smile' } });
    expect(parseStore({ ...emptyStore(), programs: [back] }).programs[0]?.checkIns[0]?.returned).toEqual({ on: TODAY, by: 'smile' });
    // An older build re-seals the vault without the field: the copy that knows it wins.
    const older = { ...back, checkIns: back.checkIns.map(({ returned: _dropped, ...c }) => c) };
    expect(mergePrograms([older], [back])[0]?.checkIns[0]?.returned).toEqual({ on: TODAY, by: 'smile' });
    expect(checkIn(back, TODAY, 'held', undefined, at(10)).checkIns[0]).not.toHaveProperty('returned');
    expect(() => annotateCheckIn(checkIn(p, TODAY, 'held', undefined, at(9)), TODAY, { returned: { on: TODAY, by: 'smile' } }, at(10))).toThrow(RangeError);
  });
});

describe('one window for entering a day', () => {
  it('is the grace days of the method for every rule', () => {
    expect(isDayEditable('2026-12-15', TODAY)).toBe(true);
    expect(isDayEditable('2026-12-14', TODAY)).toBe(false);
    expect(isDayEditable('2026-12-23', TODAY)).toBe(false);
    setMethodConfig({ graceDays: 2 });
    expect(isDayEditable('2026-12-19', TODAY)).toBe(false);
    const p = upTo(habit('q', { method: newMethod('2026-12-01'), minimum: 2 }), '2026-12-18');
    expect(methodDay(store(p), p, '2026-12-19', TODAY)).toBe('slip');
    expect(dayDetails(store(p), '2026-12-19', TODAY).habits[0]?.state).toBe('notDone');
    expect(currentStreak(store(p), TODAY)).toBe(0);
  });

  it('days logged after noon under the old rule count now', () => {
    let p = upTo(habit('q'), '2026-12-19');
    p = correctLog(p, '2026-12-20', 4, '2026-12-21T18:00:00.000Z');
    p = logDone(p, YESTERDAY, 4);
    expect(currentStreak(store(p), TODAY)).toBe(21);
  });

  it('an excused day inside the window neither breaks nor counts', () => {
    const p = upTo(habit('q'), '2026-12-20');
    const s = setDayState(store(p), YESTERDAY, 'sick', TODAY, at(9));
    expect(currentStreak(s, TODAY)).toBe(20);
  });

  it('a change of time zone moves no window: moments are local', () => {
    const p = upTo(habit('q'), '2026-12-20');
    const { env } = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process;
    const zone = env.TZ;
    const read = (tz: string) => {
      env.TZ = tz;
      return dayToMakeUp(store(p), p, NIGHT, now('09:00'), { prayerTimesOn });
    };
    const amman = read('Asia/Amman');
    expect(read('America/Los_Angeles')).toEqual(amman);
    if (zone === undefined) delete env.TZ;
    else env.TZ = zone;
  });
});

describe('sync', () => {
  const answer = (s: Store, time: string, keepsMadeUp = true) => {
    const c = localChanges(s);
    return {
      serverTime: time,
      settings: null,
      plans: c.plans,
      logs: keepsMadeUp ? c.logs : c.logs.map(({ madeUp: _dropped, ...l }) => l),
      relatives: [],
      contacts: [],
      fard: [],
      reflections: [],
      qadaLogs: [],
      programs: [],
    } as unknown as Parameters<typeof applyServerChanges>[1];
  };
  const back = markReturned(habit('q'), YESTERDAY, { on: TODAY, by: 'deed-tawba', today: TODAY }, at(9));

  it('reaches the other device, and a corrected day without one says so', () => {
    const wire = localChanges(store(back)).logs[0];
    expect(wire).toMatchObject({ amount: 0, correctedAt: at(9), madeUp: { on: TODAY, by: 'deed-tawba' } });
    expect(localChanges(store(correctLog(habit('q'), YESTERDAY, 0, at(9)))).logs[0]?.madeUp).toBe(null);
    const other = applyServerChanges(emptyStore(), answer(store(back), at(10)));
    expect(madeUpOn(other.plans[0] as Plan, YESTERDAY)).toEqual({ on: TODAY, by: 'deed-tawba' });
    expect(localChanges(other).logs).toEqual([]);
  });

  it('a build or a server that does not know it never erases it', () => {
    const mine = applyServerChanges(store(back), answer(store(back), at(10), false));
    expect(madeUpOn(mine.plans[0] as Plan, YESTERDAY)).toEqual({ on: TODAY, by: 'deed-tawba' });
    const known = { amount: 0, correctedAt: at(9), madeUp: { on: TODAY, by: 'deed-tawba' } };
    expect(mergeLogEntry({ amount: 0, correctedAt: at(9) }, known)).toEqual(known);
    expect(mergeLogEntry(known, { amount: 0, correctedAt: at(9) })).toBe(known);
    // The day was kept since: the return no longer goes with it.
    expect(mergeLogEntry(known, { amount: 4, correctedAt: at(9) }).madeUp).toBeUndefined();
    expect(mergeLogEntry(known, { amount: 0, correctedAt: at(10) }).madeUp).toBeUndefined();
  });

  it('comes back with a deleted plan', () => {
    const gone = parseStore(JSON.parse(JSON.stringify(deletePlan(store(back), 'q', at(11)))));
    const again = upsertPlan(gone, { ...habit('q'), updatedAt: at(12) }, at(12));
    expect(madeUpOn(again.plans[0] as Plan, YESTERDAY)).toEqual({ on: TODAY, by: 'deed-tawba' });
    expect(updatePlan(again, 'q', (p) => p).plans).toHaveLength(1);
  });
});
