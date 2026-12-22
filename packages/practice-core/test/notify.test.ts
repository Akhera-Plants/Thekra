import {
  describe,
  expect,
  it } from 'vitest';
import {
  arabicActs,
  capPerDay,
  createPlan,
  DEFAULT_NOTIFICATION_PREFS,
  emptyStore,
  isQuietTime,
  notificationPlan,
  NOTIFY_TEXTS,
  parseNotificationPrefs,
  startProgram,
  toggleExcusedDay,
  upsertPlan,
  type NotificationPlanInput,
  type Plan,
  type PlannedNotification,
  type Relative,
  type Store,
  answerDidNot,
  NOTIFICATION_TEXT_RULES,
  setDayState,
  setMethodConfig,
  unloggedDays,
} from '../src/index.js';

const NOW = '2026-10-28T08:00:00.000Z';
const TODAY = '2026-10-28'; // a Wednesday; Friday is the 30th

function plan(id: string, extra: Partial<Plan> = {}): Plan {
  return {
    ...createPlan(
      { id, deedSlug: 'x', title: id, unit: 'count', amount: 2, activeDaysPerWeek: 7, slots: ['09:00', '13:00'], createdOn: '2026-10-01' },
      NOW,
    ),
    ...extra,
  };
}

function storeOf(...plans: Plan[]): Store {
  return plans.reduce((s, p) => upsertPlan(s, p, NOW), emptyStore());
}

/** The other reminders alone; «what is not logged» has its own tests below. */
const PREFS = { ...DEFAULT_NOTIFICATION_PREFS, unloggedReminder: false };

const run = (store: Store, extra: Partial<NotificationPlanInput> = {}) =>
  notificationPlan({ store, prefs: PREFS, today: TODAY, now: '08:00', days: 1, ...extra });

const keys = (list: PlannedNotification[]) => list.map((n) => n.key);

describe('notificationPlan: habits', () => {
  it('reminds at each slot, and none once the day is done', () => {
    expect(keys(run(storeOf(plan('a'))))).toEqual(['habit:a:2026-10-28:09:00', 'habit:a:2026-10-28:13:00']);
    expect(run(storeOf(plan('a', { log: { [TODAY]: 2 } })))).toEqual([]);
  });

  it('the second slot only while the first did not lead to a log: past slots and done days drop', () => {
    expect(keys(run(storeOf(plan('a')), { now: '10:00' }))).toEqual(['habit:a:2026-10-28:13:00']);
    expect(run(storeOf(plan('a', { log: { [TODAY]: 2 } })), { now: '10:00' })).toEqual([]);
  });

  it('an established habit reminds once, a paused one never, an excused day not at all', () => {
    expect(keys(run(storeOf(plan('a', { establishedOn: '2026-10-20' }))))).toEqual(['habit:a:2026-10-28:09:00']);
    expect(run(storeOf(plan('a', { pausedOn: '2026-10-20' })))).toEqual([]);
    const excused = toggleExcusedDay(storeOf(plan('a')), TODAY, TODAY, NOW);
    expect(run(excused)).toEqual([]);
  });

  it('a periodic act once per due day, in its first slot', () => {
    const friday = plan('f', { rule: { kind: 'weekdays', days: [5] } });
    expect(keys(run(storeOf(friday), { days: 7, kinds: ['habit'] }))).toEqual(['habit:f:2026-10-30:09:00']);
  });

  it('quiet hours: suggested night slots drop, the night prayer and the user’s own times stay', () => {
    const late = plan('w', { habitKey: 'witr', slots: ['22:00', '23:00'] });
    const night = plan('q', { habitKey: 'qiyam-last-third', slots: ['04:00'] });
    const own = plan('o', { habitKey: 'witr', slots: ['23:30'] });
    const defaultSlotsOf = (p: Plan) => (p.habitKey === 'witr' ? ['22:00', '23:00'] : p.habitKey === 'qiyam-last-third' ? ['04:00'] : undefined);
    const out = run(storeOf(late, night, own), { days: 2, now: '05:30', defaultSlotsOf });
    expect(keys(out)).toEqual([
      'habit:w:2026-10-28:22:00',
      'habit:o:2026-10-28:23:30',
      'habit:q:2026-10-29:04:00',
      'habit:w:2026-10-29:22:00',
      'habit:o:2026-10-29:23:30',
    ]);
    expect(isQuietTime('23:00')).toBe(true);
    expect(isQuietTime('04:59')).toBe(true);
    expect(isQuietTime('05:00')).toBe(false);
  });
});

describe('notificationPlan: the policy’s own reminders', () => {
  it('evening nudge: opt-in, once a day, only while a habit is not done', () => {
    const prefs = { ...PREFS, habits: false, eveningNudge: true };
    expect(keys(run(storeOf(plan('a')), { prefs }))).toEqual(['evening:2026-10-28']);
    expect(run(storeOf(plan('a', { log: { [TODAY]: 2 } })), { prefs })).toEqual([]);
    expect(run(storeOf(plan('a')), { prefs: { ...prefs, eveningNudge: false } })).toEqual([]);
    expect(run(storeOf(plan('a')), { prefs, now: '21:00' })).toEqual([]);
  });

  it('Friday review reminder at 17:00, on by default, not once saved', () => {
    const prefs = { ...PREFS, habits: false };
    expect(run(storeOf(plan('a')), { prefs, days: 7 }).map((n) => [n.key, n.time])).toEqual([['friday:2026-10-30', '17:00']]);
    expect(run(storeOf(plan('a')), { prefs, days: 7, reviewDoneOn: (d) => d === '2026-10-30' })).toEqual([]);
    expect(run(emptyStore(), { prefs, days: 7 })).toEqual([]);
  });

  it('weekly review reminder on the chosen day', () => {
    const prefs = { ...PREFS, habits: false, reviewDay: 0, fridayTime: '20:00' };
    expect(run(storeOf(plan('a')), { prefs, days: 7 }).map((n) => [n.date, n.time])).toEqual([['2026-11-01', '20:00']]);
    expect(parseNotificationPrefs({ reviewDay: 3 }).reviewDay).toBe(3);
    expect(parseNotificationPrefs({ reviewDay: 7 }).reviewDay).toBe(5);
  });

  it('people lists: one generic reminder per due day; the private moment only when asked for', () => {
    const rel: Relative = { id: 'r1', name: 'خالتي', relation: 'خالة', rule: { kind: 'everyNDays', n: 7, anchor: '2026-10-01' }, history: [] };
    const store: Store = { ...emptyStore(), relatives: [rel, { ...rel, id: 'r2' }] };
    const out = run(store);
    expect(out).toEqual([{ kind: 'periodic', key: 'periodic:2026-10-28', date: TODAY, time: '18:00', relativeIds: ['r1', 'r2'], count: 2 }]);
    const program = startProgram({ sinSlug: 'x', category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: TODAY }, NOW);
    const withProgram: Store = { ...emptyStore(), programs: [program] };
    expect(run(withProgram)).toEqual([]);
    expect(keys(run(withProgram, { prefs: { ...PREFS, privateMoment: true } }))).toEqual(['private:2026-10-28']);
    expect(run(withProgram, { prefs: { ...PREFS, privateMoment: true }, kinds: ['habit', 'periodic'] })).toEqual([]);
  });
});

describe('the daily cap', () => {
  it('at most four a day: the rest merge into one digest counting the acts', () => {
    const many = storeOf(plan('a'), plan('b'), plan('c'));
    const out = run(many);
    expect(out).toHaveLength(4);
    expect(keys(out)).toEqual(['habit:a:2026-10-28:09:00', 'habit:b:2026-10-28:09:00', 'habit:c:2026-10-28:09:00', 'digest:2026-10-28']);
    expect(out[3]).toMatchObject({ kind: 'digest', time: '13:00', count: 3 });
    expect(run(many, { kinds: ['habit'] })).toHaveLength(3);
  });

  it('a digest of nudges only is dropped', () => {
    const entries: PlannedNotification[] = [
      { kind: 'habit', key: 'h1', date: TODAY, time: '08:00', planId: 'a' },
      { kind: 'habit', key: 'h2', date: TODAY, time: '09:00', planId: 'b' },
      { kind: 'habit', key: 'h3', date: TODAY, time: '10:00', planId: 'c' },
      { kind: 'friday', key: 'f', date: TODAY, time: '17:00' },
      { kind: 'evening', key: 'e', date: TODAY, time: '21:00' },
    ];
    expect(capPerDay(entries).map((e) => e.key)).toEqual(['h1', 'h2', 'h3']);
  });
});

describe('prefs and words', () => {
  it('parses defensively', () => {
    expect(parseNotificationPrefs(null)).toEqual(DEFAULT_NOTIFICATION_PREFS);
    expect(parseNotificationPrefs({ eveningNudge: true, eveningTime: '20:30', fridayTime: '25:00', x: 1 })).toEqual({
      ...DEFAULT_NOTIFICATION_PREFS,
      eveningNudge: true,
      eveningTime: '20:30',
    });
  });

  it('digest words count acts in Arabic forms; no text blames', () => {
    expect(arabicActs(1)).toBe('عمل واحد');
    expect(arabicActs(2)).toBe('عملان');
    expect(NOTIFY_TEXTS.ar.digestBody(5)).toBe('عندك 5 أعمال اليوم');
    expect(NOTIFY_TEXTS.ar.digestBody(12)).toBe('عندك 12 عملًا اليوم');
    expect([100, 103, 150].map(arabicActs)).toEqual(['100 عمل', '103 أعمال', '150 عملًا']);
    expect(NOTIFY_TEXTS.en.digestBody(1)).toBe('You have 1 act today');
    expect(JSON.stringify(NOTIFY_TEXTS)).not.toMatch(/فشل|قصّرت|fail|guilt/i);
  });
});

describe('what is not logged (owner 2026-12-22)', () => {
  const prefs = { ...DEFAULT_NOTIFICATION_PREFS, habits: false, fridayReview: false };
  /** Every day of October logged but `except`. */
  const kept = (except: string[], extra: Partial<Plan> = {}) => {
    const log: Record<string, number> = {};
    for (let d = 1; d <= 28; d++) log[`2026-10-${String(d).padStart(2, '0')}`] = 2;
    for (const date of except) delete log[date];
    return plan('a', { log, ...extra });
  };
  const evening = (store: Store, extra: Partial<NotificationPlanInput> = {}) => run(store, { prefs, ...extra });

  it('is on by default: one in the evening while today has something not logged', () => {
    expect(keys(evening(storeOf(kept([TODAY]))))).toEqual(['evening:2026-10-28']);
    expect(evening(storeOf(kept([])))).toEqual([]);
    expect(evening(storeOf(kept([TODAY])), { prefs: { ...prefs, unloggedReminder: false } })).toEqual([]);
  });

  it('on the last day a past day can be logged it speaks of that day, in place of the evening one', () => {
    // 7 grace days: the 21st can be logged up to the 28th, the 23rd up to the 30th.
    const store = storeOf(kept(['2026-10-21', '2026-10-23', TODAY]));
    const week = evening(store, { days: 3 });
    expect(week.map((n) => [n.kind, n.date, n.unloggedDate])).toEqual([
      ['unlogged', '2026-10-28', '2026-10-21'],
      ['evening', '2026-10-29', undefined],
      ['unlogged', '2026-10-30', '2026-10-23'],
    ]);
    expect(evening(store, { days: 3, now: '21:00' }).map((n) => n.date)).toEqual(['2026-10-29', '2026-10-30']);
  });

  it('never more than one of them a day, and «محاسبة المساء» alone plans only the evening one', () => {
    const store = storeOf(kept(['2026-10-21', TODAY]));
    expect(keys(evening(store, { prefs: { ...prefs, eveningNudge: true } }))).toEqual(['unlogged:2026-10-28']);
    expect(keys(evening(store, { prefs: { ...prefs, eveningNudge: true, unloggedReminder: false } }))).toEqual(['evening:2026-10-28']);
  });

  it('is silent on an excused day, for a paused habit, and for a day answered «لم أفعل»', () => {
    const store = storeOf(kept(['2026-10-21', TODAY]));
    expect(evening(setDayState(store, TODAY, 'sick', TODAY, NOW))).toEqual([]);
    expect(evening(storeOf(kept(['2026-10-21', TODAY], { pausedOn: TODAY })))).toEqual([]);
    expect(evening(storeOf(answerDidNot(kept(['2026-10-21']), '2026-10-21', TODAY, NOW)))).toEqual([]);
  });

  it('names no habit, blames nobody and speaks of no loss', () => {
    for (const texts of [NOTIFY_TEXTS.ar, NOTIFY_TEXTS.en]) {
      const said = `${texts.unloggedTitle} ${texts.unloggedBody}`;
      expect(said).not.toMatch(/\{|زل|ذنب|خسر|ستفقد|قصّر|فاتك|lose|slip|sin\b|failed/);
    }
    expect(NOTIFICATION_TEXT_RULES.unlogged.vars).toEqual([]);
  });

  it('unloggedDays: the oldest first, with the days left for each', () => {
    const store = storeOf(kept(['2026-10-20', '2026-10-21', '2026-10-27', TODAY]), kept(['2026-10-21'], { id: 'b' }));
    expect(unloggedDays(store, TODAY)).toEqual([
      { date: '2026-10-21', planIds: ['a', 'b'], lastDay: '2026-10-28', daysLeft: 0 },
      { date: '2026-10-27', planIds: ['a'], lastDay: '2026-11-03', daysLeft: 6 },
    ]);
    expect(unloggedDays(setDayState(store, '2026-10-21', 'travel', TODAY, NOW), TODAY).map((d) => d.date)).toEqual(['2026-10-27']);
    setMethodConfig({ graceDays: 3 });
    expect(unloggedDays(store, TODAY)).toMatchObject([{ date: '2026-10-27', daysLeft: 2 }]);
    setMethodConfig(undefined);
  });
});
