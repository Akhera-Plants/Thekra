/**
 * «فرائضي» helpers around qada (owner 2026-12-11; the app's `hub-view.ts` and `fasting-qada.ts`, reports/القضاء ونماذج
 * الإضافة.md):
 * - the prayer qada's daily pace held at what is left to make up;
 * - «تقدير تقريبي»: five prayers a day for a span of years and months, an estimate the member edits before saving,
 *   never a ruling;
 * - «قضاء الصيام»: the days owed and the days made up, kept in this browser only for now, and the days left before
 *   Ramadan as information only. No streak and no «behind» state.
 * Parsing is defensive and never throws. Pure.
 */
import {
  diffDays,
  isHijriSupported,
  isValidDate,
  nextOccurrences,
  QADA_KEYS,
  QADA_OWED_MAX,
  toHijri,
  type LocalDate,
  type QadaKey,
} from '@thekra/practice-core';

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

// ── «قضاء الصيام» ──────────────────────────────────────────────────────────────────────────────────────────────

/** Most days owed (about 66 Ramadans). */
export const FASTING_QADA_OWED_MAX = 2000;
const RAMADAN = 9;

export interface FastingQada {
  /** Days owed, 1…{@link FASTING_QADA_OWED_MAX}. */
  owed: number;
  /** Days made up, 0…`owed`. */
  done: number;
  /** The day the member started (kept for a later sync). */
  startedOn: LocalDate;
}

const isWhole = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

export function isFastingOwed(owed: number): boolean {
  return isWhole(owed, 1, FASTING_QADA_OWED_MAX);
}

/** Stored value → the record, or null (none, or unreadable). `done` above `owed` is held at `owed`. */
export function parseFastingQada(raw: unknown): FastingQada | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (!isWhole(r.owed, 1, FASTING_QADA_OWED_MAX) || !isWhole(r.done, 0, FASTING_QADA_OWED_MAX) || !isValidDate(r.startedOn)) {
    return null;
  }
  return { owed: r.owed, done: Math.min(r.done, r.owed), startedOn: r.startedOn };
}

/** Starts a record, or changes its owed days (what was made up stays, held at the new count). Null when out of range. */
export function withFastingOwed(current: FastingQada | null, owed: number, today: LocalDate): FastingQada | null {
  if (!isFastingOwed(owed)) return null;
  if (!current) return { owed, done: 0, startedOn: today };
  return { ...current, owed, done: Math.min(current.done, owed) };
}

/** Adds (or with a negative `add` takes back) made-up days, held at 0…`owed`. */
export function logFastingDays(current: FastingQada, add: number): FastingQada {
  const done = Math.max(0, Math.min(current.owed, current.done + Math.trunc(add)));
  return done === current.done ? current : { ...current, done };
}

/**
 * Days from `today` to the first of the next Ramadan (Umm al-Qura with the member's offset), or null in Ramadan itself
 * or where the browser has no Umm al-Qura calendar (the line is then not shown).
 */
export function daysUntilRamadan(today: LocalDate, hijriOffset: number): number | null {
  if (!isHijriSupported()) return null;
  try {
    if (toHijri(today, hijriOffset).month === RAMADAN) return null;
    const [first] = nextOccurrences({ kind: 'hijriYearly', month: RAMADAN, day: 1 }, today, 1, { hijriOffset });
    return first ? diffDays(today, first) : null;
  } catch {
    return null;
  }
}
