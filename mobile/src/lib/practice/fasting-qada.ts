/**
 * «قضاء الصيام» of the trial «فرائضي» (owner 2026-12-11; reports/القضاء ونماذج الإضافة.md): the member enters the days
 * he owes and logs each day he makes up (− / + with «تراجع»), and sees «أنجزت n من m» and how many days are left before
 * Ramadan, as information only. No streak, no pace, no «behind» state.
 *
 * Kept on this device only for now (the practice prefs, `fastingQada`): it does not sync yet, and the section says so.
 * Parsing is defensive and never throws. Pure.
 */

import { diffDays, isHijriSupported, isValidDate, nextOccurrences, toHijri, type LocalDate } from '@thekra/practice-core';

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

const isWhole = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** True for a count of owed days the form accepts. */
export function isFastingOwed(owed: number): boolean {
  return isWhole(owed, 1, FASTING_QADA_OWED_MAX);
}

/** Stored prefs → the record, or null (none, or unreadable). `done` above `owed` is held at `owed`. */
export function parseFastingQada(raw: unknown): FastingQada | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (!isWhole(r.owed, 1, FASTING_QADA_OWED_MAX) || !isWhole(r.done, 0, FASTING_QADA_OWED_MAX) || !isValidDate(r.startedOn)) return null;
  return { owed: r.owed, done: Math.min(r.done, r.owed), startedOn: r.startedOn };
}

/**
 * Starts a record, or changes the owed days of one (what was made up stays, held at the new count). Null when the count
 * is out of range.
 */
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
 * or where the runtime has no Umm al-Qura calendar (the line is then not shown).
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
