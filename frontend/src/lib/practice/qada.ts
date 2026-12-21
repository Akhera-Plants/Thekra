/**
 * «فرائضي» helpers around qada (owner 2026-12-11; the app's `hub-view.ts`, reports/القضاء ونماذج الإضافة.md):
 * - the prayer qada's daily pace held at what is left to make up;
 * - «تقدير تقريبي»: five prayers a day for a span of years and months, an estimate the member edits before saving,
 *   never a ruling.
 * «قضاء الصيام» lives in practice-core (`qada.ts`), synced with the settings. Pure.
 */
import { QADA_KEYS, QADA_OWED_MAX, type QadaKey } from '@thekra/practice-core';

/** The daily pace held at what is left to make up (never below 1). */
export function cappedPace(perDay: number, remaining: number): number {
  return Math.max(1, Math.min(perDay, remaining));
}

/** The longest span the estimate takes (each prayer then fits {@link QADA_OWED_MAX}). */
export const QADA_ESTIMATE_MAX_YEARS = 25;
const YEAR_DAYS = 365;
const MONTH_DAYS = 30;
const MAX_MONTHS = 11;
const PRAYERS_A_DAY = 5;

export interface QadaEstimate {
  days: number;
  /** Five prayers a day. */
  total: number;
  /** What fills the form: the total when it fits one count, otherwise `days` for each of the five prayers. */
  owed: Record<QadaKey, number>;
}

/** An approximate count from a span; null when the span is empty or out of range. */
export function qadaEstimate(years: number, months: number): QadaEstimate | null {
  const whole = (v: number, max: number) => Number.isInteger(v) && v >= 0 && v <= max;
  if (!whole(years, QADA_ESTIMATE_MAX_YEARS) || !whole(months, MAX_MONTHS)) return null;
  const days = years * YEAR_DAYS + months * MONTH_DAYS;
  if (days === 0) return null;
  const total = days * PRAYERS_A_DAY;
  const perPrayer = total > QADA_OWED_MAX;
  const owed = Object.fromEntries(
    QADA_KEYS.map((k) => [k, perPrayer ? (k === 'any' ? 0 : days) : k === 'any' ? total : 0]),
  ) as Record<QadaKey, number>;
  return { days, total, owed };
}
