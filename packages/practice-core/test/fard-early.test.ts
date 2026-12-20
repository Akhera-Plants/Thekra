import { describe, expect, it } from 'vitest';
import {
  applyServerChanges,
  buildSyncRequest,
  compareFardMarks,
  emptyStore,
  FARD_LABELS,
  FARD_STATUSES,
  fardOn,
  fardStats,
  isFardStatus,
  isWithinTime,
  localChanges,
  parseFardMarks,
  setFard,
  DEFAULT_NOTIFICATION_PREFS,
  FARD_EARLY_VERSES,
  FARD_EVIDENCE,
  fardEarlyVerseOf,
  isQuietTime,
  missesEarly,
  notificationPlan,
  NOTIFY_TEXTS,
  parseNotificationPrefs,
  type Store,
} from '../src/index.js';

const at = (minute: number) => new Date(Date.UTC(2026, 11, 19, 8, minute)).toISOString();
const today = '2026-12-19';
const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

describe('الفرائض: «في أول وقتها»', () => {
  it('is a third status, shown first, with its own labels', () => {
    expect(FARD_STATUSES).toEqual(['early', 'onTime', 'qada']);
    expect(isFardStatus('early')).toBe(true);
    expect(isFardStatus('late')).toBe(false);
    expect(FARD_LABELS.ar.early).toBeTruthy();
    expect(FARD_LABELS.en.early).toBeTruthy();
  });

  it('counts «في أول وقتها» and «في وقتها» as within the time, never «قضاء» or empty', () => {
    expect(isWithinTime('early')).toBe(true);
    expect(isWithinTime('onTime')).toBe(true);
    expect(isWithinTime('qada')).toBe(false);
    expect(isWithinTime(null)).toBe(false);
  });

  it('switches between the three marks and clears', () => {
    let s = setFard(emptyStore(), { date: today, prayer: 'fajr', status: 'early', today }, at(1));
    expect(fardOn(s, today).fajr).toBe('early');
    s = setFard(s, { date: today, prayer: 'fajr', status: 'onTime', today }, at(2));
    expect(fardOn(s, today).fajr).toBe('onTime');
    s = setFard(s, { date: today, prayer: 'fajr', status: null, today }, at(3));
    expect(fardOn(s, today).fajr).toBeNull();
  });

  it('keeps old «onTime» marks as «في وقتها» (no migration)', () => {
    const old = parseFardMarks([{ date: today, prayer: 'asr', status: 'onTime', updatedAt: at(1) }]);
    expect(old).toEqual([{ date: today, prayer: 'asr', status: 'onTime', updatedAt: at(1) }]);
    const stats = fardStats({ fard: old }, today);
    expect(stats).toMatchObject({ early: 0, onTime: 1, qada: 0 });
  });

  it('counts each status apart; a full day mixes the two within-time marks', () => {
    let s = emptyStore();
    FIVE.forEach((prayer, i) => {
      s = setFard(s, { date: '2026-12-18', prayer, status: i % 2 === 0 ? 'early' : 'onTime', today }, at(i));
    });
    s = setFard(s, { date: today, prayer: 'fajr', status: 'early', today }, at(10));
    s = setFard(s, { date: today, prayer: 'dhuhr', status: 'qada', today }, at(11));
    const stats = fardStats(s, today);
    expect(stats).toMatchObject({ markedDays: 2, allOnTimeDays: 1, early: 4, onTime: 2, qada: 1 });
    expect(stats.perPrayer.fajr).toEqual({ early: 2, onTime: 0, qada: 0 });
    expect(stats.perPrayer.dhuhr).toEqual({ early: 0, onTime: 1, qada: 1 });
  });

  it('a day with one «قضاء» is not a full day', () => {
    let s = emptyStore();
    FIVE.forEach((prayer, i) => {
      s = setFard(s, { date: today, prayer, status: prayer === 'isha' ? 'qada' : 'early', today }, at(i));
    });
    expect(fardStats(s, today).allOnTimeDays).toBe(0);
  });

  it('syncs «early» like the other marks, and breaks equal-time ties the same way on every device', () => {
    const s = setFard(emptyStore(), { date: today, prayer: 'maghrib', status: 'early', today }, at(1));
    expect(buildSyncRequest(s).changes.fard).toEqual([{ date: today, prayer: 'maghrib', status: 'early', clientUpdatedAt: at(1) }]);
    const merged = applyServerChanges(s, {
      serverTime: at(5),
      settings: null,
      plans: [],
      logs: [],
      relatives: [],
      contacts: [],
      fard: [
        { date: today, prayer: 'maghrib', status: 'early', clientUpdatedAt: at(1) },
        { date: today, prayer: 'isha', status: 'early', clientUpdatedAt: at(2) },
      ],
    });
    expect(fardOn(merged, today)).toMatchObject({ maghrib: 'early', isha: 'early' });
    expect(localChanges(merged).fard).toBeUndefined();
    const a = { status: 'early' as const, updatedAt: at(1) };
    const b = { status: 'onTime' as const, updatedAt: at(1) };
    expect(compareFardMarks(a, b)).toBe(-compareFardMarks(b, a));
    expect(compareFardMarks(b, a)).toBeGreaterThan(0);
  });
});

describe('«أول وقتها»: التذكير في وقت الصلاة والآية', () => {
  const times = { fajr: '04:50', dhuhr: '12:05', asr: '15:10', maghrib: '17:40', isha: '19:05' } as const;
  const lookup = () => ({ ...times });
  const trackFard = (statuses: Record<string, 'early' | 'onTime' | 'qada'>) => {
    let s: Store = { ...emptyStore(), settings: { ...emptyStore().settings, fardTracking: true } };
    for (const [date, status] of Object.entries(statuses)) {
      s = setFard(s, { date, prayer: 'fajr', status, today }, at(1));
    }
    return s;
  };
  const plan = (store: Store, now = '03:00', prayerTimesOn: () => typeof times | undefined = lookup) =>
    notificationPlan({ store, prefs: DEFAULT_NOTIFICATION_PREFS, today, now, days: 1, prayerTimesOn }).filter((e) => e.kind === 'fardEarly');

  it('reminds at the prayer time after three marks with none at its start', () => {
    const s = trackFard({ '2026-12-16': 'onTime', '2026-12-17': 'qada', '2026-12-18': 'onTime' });
    expect(missesEarly(s, 'fajr', today)).toBe(true);
    expect(plan(s)).toEqual([{ kind: 'fardEarly', key: `fardEarly:${today}:fajr`, date: today, time: '04:50', prayer: 'fajr' }]);
  });

  it('stops after one mark «أول وقتها», and knows nothing from fewer than three marks', () => {
    expect(plan(trackFard({ '2026-12-16': 'onTime', '2026-12-17': 'early', '2026-12-18': 'onTime' }))).toEqual([]);
    expect(plan(trackFard({ '2026-12-17': 'onTime', '2026-12-18': 'onTime' }))).toEqual([]);
  });

  it('rings only with «الفرائض» on, the city times known, the switch on, before the time and before today is marked', () => {
    const misses = { '2026-12-16': 'onTime', '2026-12-17': 'onTime', '2026-12-18': 'onTime' } as const;
    const s = trackFard(misses);
    expect(plan({ ...s, settings: { hijriOffset: 0 } })).toEqual([]);
    expect(plan(s, '03:00', () => undefined)).toEqual([]);
    expect(notificationPlan({ store: s, prefs: { ...DEFAULT_NOTIFICATION_PREFS, fardEarly: false }, today, now: '03:00', days: 1, prayerTimesOn: lookup }).filter((e) => e.kind === 'fardEarly')).toEqual([]);
    expect(plan(s, '05:00')).toEqual([]);
    expect(plan(setFard(s, { date: today, prayer: 'fajr', status: 'onTime', today }, at(2)))).toEqual([]);
  });

  it('keeps the prayer reminders outside the daily cap and the quiet hours (Fajr at 04:50)', () => {
    const s = trackFard({ '2026-12-16': 'qada', '2026-12-17': 'qada', '2026-12-18': 'qada' });
    expect(isQuietTime('04:50')).toBe(true);
    expect(plan(s).map((e) => e.time)).toEqual(['04:50']);
    expect(parseNotificationPrefs({}).fardEarly).toBe(true);
    expect(parseNotificationPrefs({ fardEarly: false }).fardEarly).toBe(false);
  });

  it('has words without blame, and the two verses take turns', () => {
    expect(NOTIFY_TEXTS.ar.fardEarlyBody('dhuhr')).toBe('دخل وقت الظهر. بادِر إليها في أول وقتها.');
    expect(NOTIFY_TEXTS.ar.fardEarlyTitle('fajr')).toBe('الفجر: أول وقتها');
    const verses = new Set(FIVE.map((p) => fardEarlyVerseOf(p, today)));
    expect([...verses].sort()).toEqual([...FARD_EARLY_VERSES].sort());
    expect(FARD_EVIDENCE).toContain(FARD_EARLY_VERSES[0]);
  });
});
