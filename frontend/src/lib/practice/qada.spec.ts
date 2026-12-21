import { describe, expect, it } from 'vitest';
import { QADA_OWED_MAX, validateQadaPlan } from '@thekra/practice-core';
import { cappedPace, qadaEstimate } from './qada';

const TODAY = '2026-12-11';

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
