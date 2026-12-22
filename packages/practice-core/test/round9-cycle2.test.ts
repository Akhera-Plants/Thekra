/**
 * Round 9, second review cycle («cycle2_core_backend.md», ر2 and on): each test failed before its fix.
 */
import { describe, expect, it } from 'vitest';
import {
  addDays,
  adoptMethod,
  applyServerChanges,
  commitmentRates,
  correctLog,
  createPlan,
  emptyStore,
  isDailyPlan,
  isPlanDueOn,
  localChanges,
  logDone,
  logSlips,
  notificationPlan,
  parseStore,
  serializeStore,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_PRAYER_TIMES,
  setFard,
  showsMinimum,
  type PrayerTimes,
  MAX_SYNCED_EXCUSED_DAYS,
  planScheduleIn,
  planStatusIn,
  newMethod,
  setDayState,
  slipsCountKey,
  status,
  type DayStateEntry,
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

describe('ر4: excused days that travel stay within what older app builds accept (60)', () => {
  const days = Array.from({ length: 80 }, (_, i) => addDays('2026-09-01', i));
  const states: DayStateEntry[] = days.map((date) => ({ date, state: 'travel' }));
  const local: Store = { ...emptyStore(), settings: { hijriOffset: 1, excusedDays: days, dayStates: states, updatedAt: NOW } };
  const sent = localChanges(local).settings;
  const echo = (over: Record<string, unknown> = {}) => ({
    serverTime: NOW,
    settings: { ...sent, ...over },
    plans: [],
    logs: [],
    relatives: [],
    contacts: [],
  });

  it('sends the newest 60 of each list', () => {
    expect(MAX_SYNCED_EXCUSED_DAYS).toBe(60);
    expect(sent?.excusedDays).toEqual(days.slice(20));
    // An excused day's reason does not travel (round 10); a busy day's state does.
    expect(sent?.dayStates).toBe(null);
    const busy: DayStateEntry[] = days.map((date) => ({ date, state: 'busy' }));
    expect(localChanges({ ...local, settings: { hijriOffset: 1, dayStates: busy, updatedAt: NOW } }).settings?.dayStates).toEqual(busy.slice(20));
  });

  it('acks the echo and keeps the older days on this device', () => {
    const after = applyServerChanges(local, echo());
    expect(after.sync.acked['settings']).toBeDefined();
    expect(localChanges(after).settings).toBeUndefined();
    expect(after.settings.excusedDays).toHaveLength(80);
  });

  it('keeps the older days under a newer full list, and takes a shorter list as the whole list', () => {
    const later = '2026-12-22T09:00:00.000Z';
    const full = applyServerChanges(local, echo({ clientUpdatedAt: later, hijriOffset: 0 }));
    expect(full.settings.hijriOffset).toBe(0);
    expect(full.settings.dayStates).toHaveLength(80);
    const short = applyServerChanges(local, echo({ clientUpdatedAt: later, excusedDays: days.slice(70), dayStates: states.slice(70) }));
    expect(short.settings.excusedDays).toEqual(days.slice(70));
    expect(short.settings.dayStates).toEqual(states.slice(70));
  });
});

describe('ر2 of the UI review: the slips line against the target', () => {
  it('says within, above, and against a target of 0', () => {
    expect(slipsCountKey(2, 3)).toBe('count');
    expect(slipsCountKey(3, 3)).toBe('count');
    expect(slipsCountKey(5, 2)).toBe('countOver');
    expect(slipsCountKey(3, 0)).toBe('countZero');
  });
});

describe('ر11: a bad Hijri offset does not throw for a fast', () => {
  it('answers instead of throwing', () => {
    const fast = habit('f', '2026-12-01', { deedSlug: 'siyam', unit: 'times', amount: 1 });
    expect(isPlanDueOn(fast, '2026-12-21', undefined, { hijriOffset: 9 })).toBe(true);
    expect(isPlanDueOn(fast, '2026-12-21', { kind: 'weekdays', days: [1] }, { hijriOffset: 9 })).toBe(true);
  });
});

describe('ر9: the evening reminder stays quiet once the day is entered', () => {
  const today = '2026-12-21';
  const sin = createPlan(
    { id: 's', deedSlug: 'sidq', title: 's', unit: 'slips', amount: 1, activeDaysPerWeek: 7, slots: ['21:00'], createdOn: '2026-12-01', method: newMethod('2026-12-01', { current: 4, target: 1 }) },
    NOW,
  );
  const run = (s: Store) =>
    notificationPlan({ store: s, prefs: { ...DEFAULT_NOTIFICATION_PREFS, eveningNudge: true, unloggedReminder: false }, today, now: '08:00', days: 1 }).filter((e) => e.kind === 'evening');

  it('does not ring after the slips are entered above the target', () => {
    expect(run(store(sin))).toHaveLength(1);
    expect(run(store(logSlips(sin, today, 3, today, NOW)))).toEqual([]);
  });

  it('still rings while another habit of the day is open', () => {
    expect(run(store(logSlips(sin, today, 3, today, NOW), habit('q', '2026-12-01')))).toHaveLength(1);
  });
});

describe('ر10: a habit begun on a device clock at 1970 is kept, on the earliest day allowed', () => {
  it('creates it and reads it back instead of throwing or dropping it', () => {
    const early = habit('e', '1970-01-01');
    expect(early.createdOn).toBe('2020-01-01');
    const raw = JSON.parse(serializeStore(store(habit('k', '2026-12-01')))) as { plans: Record<string, unknown>[] };
    raw.plans.push({ ...raw.plans[0], id: 'old', createdOn: '1970-01-01' });
    const plans = parseStore(raw, NOW).plans;
    expect(plans.map((p) => [p.id, p.createdOn])).toEqual([
      ['k', '2026-12-01'],
      ['old', '2020-01-01'],
    ]);
  });
});

describe('ر13: a reminder of yesterday that rings after midnight survives a plan made at 00:10', () => {
  const late: PrayerTimes = { ...DEFAULT_PRAYER_TIMES, isha: '23:55' };
  const later: PrayerTimes = { ...DEFAULT_PRAYER_TIMES, isha: '00:20' };
  const today = '2026-06-21';

  it('keeps yesterday\'s «بعد العشاء» at 00:15 and the isha of 00:20', () => {
    const p = habit('w', '2026-06-01', { slots: ['21:00'], slotAnchors: ['after-isha'] });
    const habits = notificationPlan({ store: store(p), prefs: DEFAULT_NOTIFICATION_PREFS, today, now: '00:10', days: 1, prayerTimesOn: () => late }).filter((e) => e.kind === 'habit');
    expect(habits.map((e) => [e.date, e.time])).toEqual([
      ['2026-06-21', '00:15'],
      ['2026-06-22', '00:15'],
    ]);
    const done = logDone(p, '2026-06-20', 4);
    const afterDone = notificationPlan({ store: store(done), prefs: DEFAULT_NOTIFICATION_PREFS, today, now: '00:10', days: 1, prayerTimesOn: () => late });
    expect(afterDone.filter((e) => e.kind === 'habit').map((e) => e.date)).toEqual(['2026-06-22']);
    let s: Store = { ...store(), settings: { ...emptyStore().settings, fardTracking: true } };
    for (const date of ['2026-06-17', '2026-06-18', '2026-06-19']) s = setFard(s, { date, prayer: 'isha', status: 'onTime', today: '2026-06-20' }, NOW);
    const fard = notificationPlan({ store: s, prefs: DEFAULT_NOTIFICATION_PREFS, today, now: '00:10', days: 1, prayerTimesOn: () => later, kinds: ['fardEarly'] });
    expect(fard.map((e) => [e.prayer, e.date, e.time])).toContainEqual(['isha', '2026-06-21', '00:20']);
  });
});

describe('ر5: a device whose clock runs ahead takes the server\'s copy and stops sending it', () => {
  const FUTURE = '2099-01-01T00:00:00.000Z';
  const echo = (s: Store) => {
    const sent = localChanges(s);
    return {
      serverTime: NOW,
      plans: (sent.plans ?? []).map((p) => ({ ...p, clientUpdatedAt: NOW })),
      logs: (sent.logs ?? []).map((l) => (l.correctedAt ? { ...l, correctedAt: NOW } : l)),
    };
  };

  it('acknowledges a plan and a corrected day stored at the server\'s time', () => {
    const p = correctLog(createPlan({ ...habit('a', '2026-12-01'), slots: ['06:00'] }, FUTURE), '2026-12-21', 2, FUTURE);
    const local = store(p);
    expect(localChanges(local).plans).toHaveLength(1);
    expect(localChanges(local).logs).toHaveLength(1);
    const after = applyServerChanges(local, echo(local));
    expect(localChanges(after).plans ?? []).toEqual([]);
    expect(localChanges(after).logs ?? []).toEqual([]);
    expect(after.plans[0]?.updatedAt).toBe(NOW);
  });

  it('still keeps a later local edit inside the allowed skew', () => {
    const p = createPlan({ ...habit('b', '2026-12-01'), slots: ['06:00'] }, '2026-12-22T09:00:00.000Z');
    const local = store(p);
    const older = { serverTime: NOW, plans: (localChanges(local).plans ?? []).map((w) => ({ ...w, clientUpdatedAt: NOW, title: 'old' })) };
    expect(applyServerChanges(local, older).plans[0]?.title).toBe(p.title);
  });
});

describe('ر3 (الواجهة): «القدر الأدنى» shows only below the amount, never on a sin habit', () => {
  const duha = (amount: number, minimum?: number) => ({ ...habit('d', '2026-12-01', { amount }), ...(minimum !== undefined ? { minimum } : {}) });
  it('is one rule for the site and the app', () => {
    expect(showsMinimum(duha(1))).toBe(false);
    expect(showsMinimum(duha(2, 2))).toBe(false);
    expect(showsMinimum(duha(4, 1))).toBe(true);
    const sinHabit = createPlan(
      { id: 's', deedSlug: 'sidq', title: 's', unit: 'slips', amount: 1, activeDaysPerWeek: 7, slots: ['21:00'], createdOn: '2026-12-01', method: newMethod('2026-12-01', { current: 4, target: 1 }) },
      NOW,
    );
    expect(showsMinimum({ ...sinHabit, amount: 4, minimum: 1 })).toBe(false);
  });
});
