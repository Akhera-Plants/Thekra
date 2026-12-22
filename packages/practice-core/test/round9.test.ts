/**
 * Round 9 fixes (the reviewers' notes, «خطة الإصلاح»): the slips package (S…) and the core package (W2-…). Each test
 * failed before its fix.
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  addDays,
  adherence,
  adoptMethod,
  anchorRingsNextDay,
  archivePlan,
  createPlan,
  createRelative,
  currentStreak,
  dayAgenda,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_PRAYER_TIMES,
  emptyStore,
  excuseOfYesterday,
  graduationReady,
  habitCompletion,
  habitMilestones,
  isForbiddenFastingDay,
  isPlanDueOn,
  limits,
  logDone,
  logForDay,
  longestStreak,
  methodDay,
  newMethod,
  notificationPlan,
  orderedSlots,
  pausePlan,
  planAsksOn,
  plansNotAskedOn,
  presence,
  relapseChoices,
  resolveAnchor,
  restorePlanInStore,
  runStatus,
  setDayState,
  setFard,
  setMethodConfig,
  startProgram,
  status,
  stepChoices,
  streakDay,
  suggestedTarget,
  usualDeedDue,
  validatePlan,
  type AgendaOccasion,
  type DeedWindow,
  type Plan,
  type PrayerTimes,
  type Store,
} from '../src/index.js';

const NOW = '2026-12-22T08:00:00.000Z';
const store = (...plans: Plan[]): Store => ({ ...emptyStore(), plans });

function habit(id: string, createdOn: string, extra: Partial<Parameters<typeof createPlan>[0]> = {}): Plan {
  return createPlan({ id, deedSlug: 'quran', title: id, unit: 'count', amount: 4, activeDaysPerWeek: 7, slots: ['09:00'], createdOn, ...extra }, NOW);
}

function logDays(p: Plan, from: string, n: number, amount = 4): Plan {
  let out = p;
  for (let i = 0; i < n; i++) out = logDone(out, addDays(from, i), amount);
  return out;
}

afterEach(() => setMethodConfig(undefined));

describe('S1: a sin against people has the target 0 from the first day (م1)', () => {
  const sin = createPlan(
    { id: 's', deedSlug: 'hifz-al-lisan', title: 's', unit: 'slips', amount: 1, activeDaysPerWeek: 7, slots: ['21:00'], createdOn: '2026-12-01', method: newMethod('2026-12-01', { current: 4, target: 0 }) },
    NOW,
  );

  it('suggests 0 and offers no easier target after a relapse', () => {
    expect(suggestedTarget(4)).toBe(2);
    expect(suggestedTarget(4, undefined, 'haqq_ibad')).toBe(0);
    expect(relapseChoices(sin).length).toBeGreaterThan(0);
    expect(relapseChoices(sin, undefined, 'haqq_ibad')).toEqual([]);
  });
});

describe('S2: «عملك المعتاد يُكتب لك» after illness or travel only (م2، م3)', () => {
  const today = '2026-12-20';
  const yesterday = addDays(today, -1);
  const base = store(logDays(habit('a', '2026-11-01'), '2026-11-01', 48));
  const after = (state: 'sick' | 'travel' | 'busy' | 'shari') => setDayState(base, yesterday, state, yesterday, NOW);

  it('is due after a sick or travel day, never after a legal bar or a busy day', () => {
    expect(usualDeedDue(after('sick'), today)).toBe(true);
    expect(usualDeedDue(after('travel'), today)).toBe(true);
    expect(excuseOfYesterday(after('shari'), today)).toBe(null);
    expect(usualDeedDue(after('shari'), today)).toBe(false);
    expect(usualDeedDue(after('busy'), today)).toBe(false);
  });
});

describe('S3: a day of a legal bar does not ask prayer or fasting (م6)', () => {
  const day = '2026-12-21';
  const duha = habit('duha', '2026-12-01', { deedSlug: 'nawafil', unit: 'times', amount: 1 });
  const fast = habit('fast', '2026-12-01', { deedSlug: 'siyam', unit: 'times', amount: 1 });
  const quran = habit('quran', '2026-12-01');
  const s = setDayState(store(duha, fast, quran), day, 'shari', day, NOW);

  it('lists the Quran only, hides the barred acts everywhere, and keeps the streak', () => {
    const ids = dayAgenda(s, day).flatMap((i) => (i.kind === 'habit' ? [i.planId] : []));
    expect(ids).toEqual(['quran']);
    expect(plansNotAskedOn(s, day)).toEqual([]);
    expect(streakDay(s, day)).toBe('skipped');
  });

  it('is never a slip of a method habit', () => {
    const withMethod = { ...duha, method: newMethod('2026-12-01') };
    const t = setDayState(store(withMethod), day, 'shari', day, NOW);
    expect(methodDay(t, withMethod, day, addDays(day, 5))).toBe('none');
  });
});

describe('S4: a method habit is measured by its milestones (م7)', () => {
  const start = '2026-08-01';
  const p = logDays(habit('m', start, { method: newMethod(start), minimum: 2 }), start, 66);
  const today = addDays(start, 70);

  it('reads 66 of 90 performed days: not made, no «تعدّيت أصعب فترة»', () => {
    const c = habitCompletion(p, today);
    expect(c.targetDays).toBe(90);
    expect(c.doneDays).toBe(66);
    expect(c.percent).toBe(73);
    expect(c.established).toBe(false);
    expect(graduationReady(p, today)).toBe(false);
    expect(habitMilestones(p, today).map((m) => m.key)).not.toContain('hardest-passed');
  });

  it('does not count a day under the minimum', () => {
    const low = logDone(habit('l', start, { method: newMethod(start), minimum: 3 }), start, 1);
    expect(habitCompletion(low, start).doneDays).toBe(0);
  });
});

describe('S6: no «خفّف» in the weekly review for a method habit (م9)', () => {
  it('offers only increase or keep', () => {
    const p = habit('m', '2026-12-01', { amount: 10, method: newMethod('2026-12-01') });
    expect(stepChoices(p, '2026-12-20')).not.toContain('lighten');
    expect(stepChoices({ ...p, method: undefined } as Plan, '2026-12-20')).toContain('lighten');
  });
});

describe('S8: one count for sin habits and «تخفّف» programs (م13)', () => {
  it('refuses a fourth sin of either kind', () => {
    const slips = (id: string) =>
      createPlan({ id, deedSlug: id, title: id, unit: 'slips', amount: 1, activeDaysPerWeek: 7, slots: ['21:00'], createdOn: '2026-12-01', method: newMethod('2026-12-01', { current: 3, target: 1 }) }, NOW);
    const program = startProgram({ sinSlug: 'ghibah', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: '2026-12-10' }, NOW);
    const s: Store = { ...store(slips('sidq'), slips('ghadd-basar')), programs: [program] };
    const l = limits(s, '2026-12-20');
    expect(l.sin.count).toBe(3);
    expect(l.canAdd('sin')).toBe(false);
    expect(l.canAdd('program')).toBe(false);
  });
});

describe('S9: the evening reminder follows the streak (م17)', () => {
  const today = '2026-12-21';
  const run = (s: Store, extra: Partial<Parameters<typeof notificationPlan>[0]> = {}) =>
    notificationPlan({ store: s, prefs: { ...DEFAULT_NOTIFICATION_PREFS, eveningNudge: true }, today, now: '08:00', days: 1, ...extra }).filter((e) => e.kind === 'evening');

  it('stays quiet on a complete day with a periodic act still open', () => {
    const daily = logDone(habit('a', '2026-12-01'), today, 4);
    const weekly = habit('w', '2026-12-01', { rule: { kind: 'weekdays', days: [1] }, activeDaysPerWeek: 1 });
    expect(run(store(daily, weekly), { habitOf: (p) => (p.id === 'w' ? { unit: 'count', track: 'periodic' } : { unit: 'count', track: 'timed' }) })).toEqual([]);
  });

  it('stays quiet on a busy day with one act logged', () => {
    const s = setDayState(store(logDone(habit('a', '2026-12-01'), today, 1), habit('b', '2026-12-01')), today, 'busy', today, NOW);
    expect(run(s)).toEqual([]);
  });

  it('rings on an incomplete day', () => {
    expect(run(store(habit('a', '2026-12-01')))).toHaveLength(1);
  });
});

describe('S10: a habit with no rule is daily only on seven days (م18)', () => {
  it('leaves a three-day habit without a method', () => {
    const p = habit('t', '2026-12-01', { activeDaysPerWeek: 3 });
    expect(adoptMethod(p, '2026-12-21').method).toBeUndefined();
    expect(adoptMethod(habit('d', '2026-12-01'), '2026-12-21').method).toBeDefined();
  });
});

describe('S11: a restore after the threshold opens a new count (م19)', () => {
  it('starts the run on the restore day', () => {
    const p = logDays(habit('m', '2026-11-01', { method: newMethod('2026-11-01') }), '2026-11-01', 20);
    const archived = archivePlan(store(p), 'm', '2026-11-21', NOW);
    const { store: back, reset } = restorePlanInStore(archived, 'm', '2026-11-25', NOW);
    expect(reset).toBe(true);
    expect(back.plans[0]?.method?.runFrom).toBe('2026-11-25');
    expect(back.plans[0]?.method?.runs?.[0]?.performed).toBe(20);
  });
});

describe('S14: excused days inside a running count are kept (م4)', () => {
  it('an old trip stays excused after 100 days, and the run and longest streak do not change', () => {
    const start = '2026-06-01';
    const p = logDays(habit('m', start, { method: newMethod(start), minimum: 2 }), start, 220);
    const trip = ['2026-06-20', '2026-06-21', '2026-06-22'];
    const withGap: Plan = { ...p, log: Object.fromEntries(Object.entries(p.log).filter(([d]) => !trip.includes(d))) };
    let s = store(withGap);
    for (const d of trip) s = setDayState(s, d, 'travel', '2026-06-22', NOW);
    const today = '2026-10-01';
    const before = { run: runStatus(s, withGap, today), longest: longestStreak(s, today, { now: Date.parse('2026-10-01T20:00:00Z') }) };
    s = setDayState(s, today, 'busy', today, NOW);
    expect(s.settings.dayStates?.map((e) => e.date)).toEqual([...trip, today]);
    const plan = s.plans[0] as Plan;
    for (const d of trip) expect(methodDay(s, plan, d, today)).toBe('excuse');
    expect(runStatus(s, plan, today)?.relapse).toBe(before.run?.relapse ?? null);
    expect(longestStreak(s, today, { now: Date.parse('2026-10-01T20:00:00Z') })).toBe(before.longest);
  });
});

describe('W2-1: no fast on the Eids and the days of Tashriq (م5)', () => {
  const bid = habit('bid', '2027-01-01', { deedSlug: 'siyam', unit: 'times', amount: 1, rule: { kind: 'hijriMonthDays', days: [13, 14, 15] } });
  const monThu = habit('mt', '2027-01-01', { deedSlug: 'siyam', unit: 'times', amount: 1, rule: { kind: 'weekdays', days: [1, 4] }, activeDaysPerWeek: 2 });

  it('knows the forbidden days (Umm al-Qura, offset 0)', () => {
    expect(isForbiddenFastingDay('2027-03-09')).toBe(true); // 1 Shawwal 1448
    expect(isForbiddenFastingDay('2027-03-10')).toBe(false);
    expect(isForbiddenFastingDay('2027-05-15')).toBe(false); // 9 Dhu al-Hijja (Arafah)
    for (const d of ['2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19']) expect(isForbiddenFastingDay(d)).toBe(true);
    expect(isForbiddenFastingDay('2027-05-20')).toBe(false);
  });

  it('does not ask a fast on 13 Dhu al-Hijja nor on a Monday of Tashriq', () => {
    expect(planAsksOn(bid, '2027-05-19')).toBe(false);
    expect(planAsksOn(bid, '2027-05-20')).toBe(true);
    expect(planAsksOn(monThu, '2027-05-17')).toBe(false);
    expect(planAsksOn(monThu, '2027-05-20')).toBe(true);
    expect(isPlanDueOn(habit('q', '2027-01-01'), '2027-05-17')).toBe(true);
  });

  it('shows the fast nowhere that day and never counts it missed', () => {
    const s = store(monThu);
    expect(dayAgenda(s, '2027-05-17')).toEqual([]);
    expect(plansNotAskedOn(s, '2027-05-17')).toEqual([]);
    expect(streakDay(s, '2027-05-17')).toBe('skipped');
    const kept = [logDone(monThu, '2027-05-10', 1), '2027-05-13', '2027-05-20'].reduce<Plan>((p, d) => (typeof d === 'string' ? logDone(p, d, 1) : d), monThu);
    expect(adherence(kept, '2027-05-10', '2027-05-23')).toBe(1);
    expect(currentStreak(store(kept), '2027-05-20', { now: Date.parse('2027-05-20T20:00:00Z') })).toBe(3);
  });

  it('offers no fasting occasion on 13 Dhu al-Hijja', () => {
    const occasion: AgendaOccasion = { key: 'ayyam-bid', titleAr: 'الأيام البيض', titleEn: 'White days', deed: 'siyam', rule: { kind: 'hijriMonthDays', days: [13, 14, 15] } };
    const s = store();
    expect(dayAgenda(s, '2027-05-19', { occasions: [occasion] })).toEqual([]);
    expect(dayAgenda(s, '2027-05-20', { occasions: [occasion] })).toHaveLength(1);
    const reminded = notificationPlan({ store: s, prefs: { ...DEFAULT_NOTIFICATION_PREFS, occasions: true }, today: '2027-05-17', now: '08:00', days: 4, occasions: [occasion] });
    expect(reminded.filter((e) => e.kind === 'occasion').map((e) => e.occasionDate)).toEqual(['2027-05-20']);
  });
});

describe('W2-2: relapse and adherence leave out archived and excused days (م11، ش-3)', () => {
  it('is ok while archived, on the day of return, over a trip, and for a Friday habit', () => {
    const p = logDone(habit('a', '2026-10-01'), '2026-10-01', 4);
    expect(status(pausePlan(p, '2026-10-02', NOW), '2026-10-20')).toBe('ok');
    const resumed = { ...pausePlan(p, '2026-10-02', NOW), resumedOn: '2026-10-16' };
    expect(status(resumed, '2026-10-16')).toBe('ok');
    const trip = new Set(Array.from({ length: 7 }, (_, i) => addDays('2026-10-14', i)));
    expect(status(logDone(p, '2026-10-13', 4), '2026-10-20', { isExcused: (d) => trip.has(d) })).toBe('ok');
    const friday = logDone(habit('f', '2026-10-02', { rule: { kind: 'weekdays', days: [5] }, activeDaysPerWeek: 1 }), '2026-10-02', 4);
    expect(status(friday, '2026-10-15')).toBe('ok');
  });

  it('counts nine days kept then an archive as almost full', () => {
    const p = pausePlan(logDays(habit('a', '2026-10-01'), '2026-10-01', 9), '2026-10-10', NOW);
    expect(adherence({ ...p, resumedOn: '2026-10-25' }, '2026-10-01', '2026-10-24')).toBeGreaterThan(0.9);
  });
});

describe('W2-3: more on a past day already done keeps it in the streak (ش-1)', () => {
  it('stays 5 after a late «+» on a kept day', () => {
    const p = logDays(habit('a', '2026-10-01'), '2026-10-01', 5);
    const late = logForDay(p, '2026-10-02', 1, '2026-10-05', '2026-10-05T20:00:00.000Z');
    expect(currentStreak(store(late), '2026-10-05', { now: Date.parse('2026-10-05T20:00:00Z') })).toBe(5);
  });
});

describe('W2-4: an anchor past midnight rings on the next day, «قبل النوم» after isha (م14)', () => {
  const late: PrayerTimes = { ...DEFAULT_PRAYER_TIMES, isha: '23:55' };
  const later: PrayerTimes = { ...DEFAULT_PRAYER_TIMES, isha: '00:20' };

  it('resolves the times and the day', () => {
    expect(resolveAnchor('after-isha', late)).toBe('00:15');
    expect(anchorRingsNextDay('after-isha', late)).toBe(true);
    expect(resolveAnchor('before-sleep', late)).toBe('00:15');
    expect(resolveAnchor('before-sleep', later)).toBe('00:40');
    expect(anchorRingsNextDay('after-isha', DEFAULT_PRAYER_TIMES)).toBe(false);
    expect(resolveAnchor('before-sleep', DEFAULT_PRAYER_TIMES)).toBe(resolveAnchor('before-sleep'));
  });

  it('plans the habit and the isha reminder on the next day', () => {
    const today = '2026-06-20';
    const p = habit('w', '2026-06-01', { slots: ['21:00'], slotAnchors: ['after-isha'] });
    const habitEntries = notificationPlan({ store: store(p), prefs: DEFAULT_NOTIFICATION_PREFS, today, now: '08:00', days: 1, prayerTimesOn: () => late }).filter((e) => e.kind === 'habit');
    expect(habitEntries.map((e) => [e.date, e.time])).toEqual([['2026-06-21', '00:15']]);
    let s: Store = { ...store(), settings: { ...emptyStore().settings, fardTracking: true } };
    for (const date of ['2026-06-17', '2026-06-18', '2026-06-19']) s = setFard(s, { date, prayer: 'isha', status: 'onTime', today }, NOW);
    const fard = notificationPlan({ store: s, prefs: DEFAULT_NOTIFICATION_PREFS, today, now: '08:00', days: 1, prayerTimesOn: () => later, kinds: ['fardEarly'] });
    expect(fard.map((e) => [e.prayer, e.date, e.time])).toEqual([['isha', '2026-06-21', '00:20']]);
  });
});

describe('W2-5: a busy day is complete only by a habit it asks (م23)', () => {
  it('a Friday habit logged on a busy Tuesday does not complete it', () => {
    const tuesday = '2026-12-22';
    const daily = habit('a', '2026-12-01');
    const friday = logDone(habit('f', '2026-12-01', { rule: { kind: 'weekdays', days: [5] }, activeDaysPerWeek: 1 }), tuesday, 4);
    const s = setDayState(store(daily, friday), tuesday, 'busy', tuesday, NOW);
    expect(streakDay(s, tuesday)).toBe('incomplete');
  });
});

describe('W2-6: a plan of some weekdays aims for its own days (ش-7)', () => {
  it('kept every Monday and Thursday is near full', () => {
    let p = habit('mt', '2026-11-01', { rule: { kind: 'weekdays', days: [1, 4] } });
    for (let d = '2026-11-01'; d <= '2026-11-30'; d = addDays(d, 1)) if (isPlanDueOn(p, d)) p = logDone(p, d, 4);
    expect(adherence(p, '2026-11-01', '2026-11-30')).toBeGreaterThan(0.9);
  });
});

describe('W2-7: a person is not due before he was added (ش-8)', () => {
  it('leaves a February day whole when the person came in March', () => {
    const rel = createRelative({ id: 'r', name: 'خالتي', relation: 'خالة', rule: { kind: 'everyNDays', n: 7, anchor: '2026-03-01' } }, NOW);
    const p = logDone(habit('a', '2026-02-10'), '2026-02-10', 4);
    const s: Store = { ...store(p), relatives: [rel] };
    expect(presence(s, '2026-02-10', '2026-02-10')[0]?.share).toBe(1);
  });
});

describe('W2-8: a plan the clients create is one the server accepts (ش-12)', () => {
  it('holds the server limits', () => {
    const ok = habit('a', '2026-12-01');
    expect(validatePlan({ ...ok, title: 'x'.repeat(201) })).toMatch(/title/);
    expect(validatePlan({ ...ok, amount: 100_001 })).toMatch(/amount/);
    expect(validatePlan({ ...ok, deedSlug: 'Not A Slug' })).toMatch(/deedSlug/);
    expect(validatePlan({ ...ok, habitKey: 'Bad Key' })).toMatch(/habitKey/);
    expect(validatePlan({ ...ok, slots: Array.from({ length: 13 }, (_, i) => `${String(i + 5).padStart(2, '0')}:00`) })).toMatch(/slots/);
  });
});

describe('W2-10: a plan cannot reach far into the past (ش-19)', () => {
  it('refuses an old start and reads at most ten years back', () => {
    expect(validatePlan({ ...habit('a', '2026-12-01'), createdOn: '1000-01-01' })).toMatch(/createdOn/);
    const p = logDays(habit('a', '2020-01-01'), '2020-01-01', 10);
    expect(longestStreak(store(p), '2030-06-01', { now: Date.parse('2030-06-01T20:00:00Z') })).toBe(0);
    expect(longestStreak(store(p), '2025-06-01', { now: Date.parse('2025-06-01T20:00:00Z') })).toBe(10);
  });
});

describe('W2-11: night slots after the evening ones (ت-1)', () => {
  it('orders a witr of 03:00, 22:00 and 23:00 from the evening', () => {
    const witr: DeedWindow = { from: 'isha', fromMinutes: 20, to: 'fajr', toMinutes: -10, anchors: ['after-isha', 'before-sleep'] };
    expect(orderedSlots(['03:00', '22:00', '23:00'], witr).slots).toEqual(['22:00', '23:00', '03:00']);
    expect(orderedSlots(['03:00', '22:00', '23:00']).slots).toEqual(['03:00', '22:00', '23:00']);
  });
});
