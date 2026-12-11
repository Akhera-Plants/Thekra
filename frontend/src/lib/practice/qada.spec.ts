import { describe, expect, it } from 'vitest';
import { addDays, QADA_OWED_MAX, toHijri, validateQadaPlan } from '@thekra/practice-core';
import {
  cappedPace,
  daysUntilRamadan,
  FASTING_QADA_OWED_MAX,
  logFastingDays,
  parseFastingQada,
  qadaEstimate,
  withFastingOwed,
} from './qada';

const TODAY = '2026-12-11';

describe('«قضاء الصيام» record', () => {
  it('parses a valid record and holds what was made up at the days owed', () => {
    expect(parseFastingQada({ owed: 10, done: 3, startedOn: TODAY })).toEqual({ owed: 10, done: 3, startedOn: TODAY });
    expect(parseFastingQada({ owed: 4, done: 9, startedOn: TODAY })).toEqual({ owed: 4, done: 4, startedOn: TODAY });
  });

  it('drops anything unreadable without throwing', () => {
    const bad = [
      null,
      'x',
      5,
      [],
      {},
      { owed: 0, done: 0, startedOn: TODAY },
      { owed: 2.5, done: 0, startedOn: TODAY },
      { owed: 3, done: -1, startedOn: TODAY },
      { owed: FASTING_QADA_OWED_MAX + 1, done: 0, startedOn: TODAY },
      { owed: 3, done: 0, startedOn: '11/12/2026' },
    ];
    for (const raw of bad) expect(parseFastingQada(raw)).toBeNull();
  });

  it('starts a record, and a new count keeps what was made up', () => {
    expect(withFastingOwed(null, 6, TODAY)).toEqual({ owed: 6, done: 0, startedOn: TODAY });
    const later = { owed: 6, done: 4, startedOn: '2026-01-01' };
    expect(withFastingOwed(later, 10, TODAY)).toEqual({ owed: 10, done: 4, startedOn: '2026-01-01' });
    expect(withFastingOwed(later, 3, TODAY)).toEqual({ owed: 3, done: 3, startedOn: '2026-01-01' });
    expect(withFastingOwed(later, 0, TODAY)).toBeNull();
  });

  it('logs and takes back days within 0…owed, and an undo restores the count', () => {
    const r = { owed: 2, done: 1, startedOn: TODAY };
    const plus = logFastingDays(r, 1);
    expect(plus.done).toBe(2);
    expect(logFastingDays(plus, 1)).toBe(plus);
    expect(logFastingDays(plus, -1)).toEqual(r);
    expect(logFastingDays({ ...r, done: 0 }, -1).done).toBe(0);
  });
});

describe('days until Ramadan', () => {
  it('counts to the first of the next Ramadan, with the member’s offset', () => {
    const n = daysUntilRamadan(TODAY, 0);
    expect(n).not.toBeNull();
    const first = addDays(TODAY, n ?? 0);
    expect(toHijri(first)).toMatchObject({ month: 9, day: 1 });
    expect(daysUntilRamadan(TODAY, 1)).toBe((n ?? 0) - 1);
  });

  it('says nothing during Ramadan', () => {
    const first = addDays(TODAY, daysUntilRamadan(TODAY, 0) ?? 0);
    expect(daysUntilRamadan(first, 0)).toBeNull();
    expect(daysUntilRamadan(addDays(first, 10), 0)).toBeNull();
  });
});

describe('prayer qada estimate', () => {
  it('counts five prayers a day for the span', () => {
    expect(qadaEstimate(0, 1)).toMatchObject({ days: 30, total: 150 });
    expect(qadaEstimate(1, 0)).toMatchObject({ days: 365, total: 1825 });
  });

  it('fills one total when it fits, otherwise each prayer with the days', () => {
    expect(qadaEstimate(2, 0)?.owed).toEqual({ fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, any: 3650 });
    expect(qadaEstimate(10, 0)?.owed).toEqual({ fajr: 3650, dhuhr: 3650, asr: 3650, maghrib: 3650, isha: 3650, any: 0 });
  });

  it('gives a plan practice-core accepts, up to the longest span', () => {
    for (const [y, m] of [
      [0, 1],
      [5, 5],
      [25, 11],
    ] as const) {
      const e = qadaEstimate(y, m);
      expect(e).not.toBeNull();
      expect(validateQadaPlan({ owed: e?.owed, perDay: 1, startedOn: TODAY })).toBeNull();
    }
    expect(Math.max(...Object.values(qadaEstimate(25, 11)?.owed ?? {}))).toBeLessThanOrEqual(QADA_OWED_MAX);
  });

  it('refuses an empty or out-of-range span', () => {
    for (const [y, m] of [
      [0, 0],
      [26, 0],
      [0, 12],
      [-1, 3],
      [1.5, 0],
    ]) {
      expect(qadaEstimate(y, m)).toBeNull();
    }
  });
});

describe('daily pace', () => {
  it('is held at what is left, never below 1', () => {
    expect(cappedPace(10, 4)).toBe(4);
    expect(cappedPace(3, 40)).toBe(3);
    expect(cappedPace(5, 0)).toBe(1);
  });
});
