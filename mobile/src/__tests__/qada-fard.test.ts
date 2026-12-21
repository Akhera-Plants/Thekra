/**
 * Qada in «فرائضي»: the days left before Ramadan in the app's words (the fasting record itself is tested in
 * practice-core), the approximate estimate of prayers owed and the daily pace held at what is left (hub-view.ts).
 */

import i18next from 'i18next';
import { addDays, daysUntilRamadan, QADA_OWED_MAX, toHijri, validateQadaPlan } from '@thekra/practice-core';
import ar from '../lib/i18n/ar.json';
import { cappedPace, qadaEstimate } from '../lib/practice/hub-view';

const TODAY = '2026-12-11';

describe('days until Ramadan', () => {
  it('counts to the first of the next Ramadan', () => {
    const n = daysUntilRamadan(TODAY, 0);
    expect(n).not.toBeNull();
    const first = addDays(TODAY, n ?? 0);
    expect(toHijri(first)).toMatchObject({ month: 9, day: 1 });
    expect(toHijri(addDays(first, -1)).month).toBe(8);
  });

  it('follows the member’s Hijri offset', () => {
    const plain = daysUntilRamadan(TODAY, 0) ?? 0;
    expect(daysUntilRamadan(TODAY, 1)).toBe(plain - 1);
  });

  it('says nothing during Ramadan', () => {
    const first = addDays(TODAY, daysUntilRamadan(TODAY, 0) ?? 0);
    expect(daysUntilRamadan(first, 0)).toBeNull();
    expect(daysUntilRamadan(addDays(first, 10), 0)).toBeNull();
  });

  it('reads in Arabic with the right form', async () => {
    const i18n = i18next.createInstance();
    await i18n.init({ resources: { ar: { translation: ar } }, lng: 'ar', interpolation: { escapeValue: false }, compatibilityJSON: 'v4' });
    const t = i18n.getFixedT('ar');
    expect(t('homeLayout.fastingQada.untilRamadan', { count: 2 })).toBe('بقي على رمضان يومان');
    expect(t('homeLayout.fastingQada.untilRamadan', { count: 7 })).toBe('بقيت على رمضان 7 أيام');
    expect(t('homeLayout.fastingQada.untilRamadan', { count: 59 })).toBe('بقي على رمضان 59 يومًا');
    expect(t('homeLayout.fastingQada.untilRamadan', { count: 200 })).toBe('بقي على رمضان 200 يوم');
    expect(t('homeLayout.qada.estimate.result', { count: 1825 })).toBe('نحو 1825 صلاة');
  });
});


describe('prayer qada estimate', () => {
  it('counts five prayers a day for the span', () => {
    expect(qadaEstimate(0, 1)).toMatchObject({ days: 30, total: 150 });
    expect(qadaEstimate(1, 0)).toMatchObject({ days: 365, total: 1825 });
    expect(qadaEstimate(1, 6)).toMatchObject({ days: 545, total: 2725 });
  });

  it('fills one total when it fits, otherwise each prayer with the days', () => {
    expect(qadaEstimate(2, 0)?.owed).toEqual({ fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, any: 3650 });
    expect(qadaEstimate(10, 0)?.owed).toEqual({ fajr: 3650, dhuhr: 3650, asr: 3650, maghrib: 3650, isha: 3650, any: 0 });
  });

  it('gives a plan practice-core accepts, up to the longest span', () => {
    for (const [y, m] of [[0, 1], [5, 5], [25, 11]] as const) {
      const e = qadaEstimate(y, m);
      expect(e).not.toBeNull();
      expect(validateQadaPlan({ owed: e?.owed, perDay: 1, startedOn: TODAY })).toBeNull();
    }
    expect(Math.max(...Object.values(qadaEstimate(25, 11)?.owed ?? {}))).toBeLessThanOrEqual(QADA_OWED_MAX);
  });

  it('refuses an empty or out-of-range span', () => {
    expect(qadaEstimate(0, 0)).toBeNull();
    expect(qadaEstimate(26, 0)).toBeNull();
    expect(qadaEstimate(0, 12)).toBeNull();
    expect(qadaEstimate(-1, 3)).toBeNull();
    expect(qadaEstimate(1.5, 0)).toBeNull();
  });
});

describe('daily pace', () => {
  it('is held at what is left, never below 1', () => {
    expect(cappedPace(10, 4)).toBe(4);
    expect(cappedPace(3, 40)).toBe(3);
    expect(cappedPace(5, 0)).toBe(1);
  });
});
