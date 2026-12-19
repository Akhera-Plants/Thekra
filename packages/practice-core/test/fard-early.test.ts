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
