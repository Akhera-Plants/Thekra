/**
 * «نذكّرك به» of the «عمل دوري» form (owner 2026-12-11; reports/القضاء ونماذج الإضافة.md): the member picks how
 * often to be reminded, never which day. Each choice maps to an existing rule, `everyNDays` counted from the save day
 * (a month is 30 days, three months 91), so practice-core gets no new rule kind. «بلا تذكير» keeps a monthly rule and
 * mutes the act's reminders with the existing per-act switch (`mutedActs`); the screens then never show such an act
 * as due or late ({@link isSilentAct}). Pure.
 */

import { isCustomPeriodic, periodicActKeyOf, type LocalDate, type Plan, type Rule } from '@thekra/practice-core';

export const INTERVAL_PRESETS = ['week', 'twoWeeks', 'month', 'threeMonths'] as const;
export type IntervalPreset = (typeof INTERVAL_PRESETS)[number];

export const INTERVAL_UNITS = ['days', 'weeks', 'months'] as const;
export type IntervalUnit = (typeof INTERVAL_UNITS)[number];

/** A preset, «مدة أخرى» (its number and unit), or «بلا تذكير». */
export type ReminderChoice = IntervalPreset | 'other' | 'none';

export interface ReminderInterval {
  choice: ReminderChoice;
  /** «مدة أخرى» only: the number, {@link OTHER_MIN}…{@link OTHER_MAX}. */
  n: number;
  /** «مدة أخرى» only. */
  unit: IntervalUnit;
}

const PRESET_DAYS: Record<IntervalPreset, number> = { week: 7, twoWeeks: 14, month: 30, threeMonths: 91 };
const UNIT_DAYS: Record<IntervalUnit, number> = { days: 1, weeks: 7, months: 30 };
const OTHER_MIN = 2;
export const OTHER_MAX = 365;
/** «مدة أخرى» is a year at most (12 months of 30 days fit). */
const MAX_INTERVAL_DAYS = 365;
/** The rule an act with no reminder keeps (its reminders are muted): once a month. */
export const NO_REMINDER_DAYS = PRESET_DAYS.month;
const DEFAULT_OTHER = { n: 3, unit: 'days' as IntervalUnit };

export function intervalOf(choice: ReminderChoice): ReminderInterval {
  return { choice, ...DEFAULT_OTHER };
}

/** A deed that comes when something happens starts with no reminder, a monthly suggestion monthly, the rest weekly. */
export function defaultInterval(onEvent: boolean, monthly = false): ReminderInterval {
  return intervalOf(onEvent ? 'none' : monthly ? 'month' : 'week');
}

/** The days between two reminders, or null when «مدة أخرى» is out of range. «بلا تذكير» keeps the monthly rule. */
export function intervalDays(interval: ReminderInterval): number | null {
  if (interval.choice === 'none') return NO_REMINDER_DAYS;
  if (interval.choice !== 'other') return PRESET_DAYS[interval.choice];
  const { n, unit } = interval;
  if (!Number.isInteger(n) || n < OTHER_MIN || n > OTHER_MAX) return null;
  const days = n * UNIT_DAYS[unit];
  return days <= MAX_INTERVAL_DAYS ? days : null;
}

/** The rule, counted from `today` (the save day), or null when the interval is invalid. */
export function intervalRule(interval: ReminderInterval, today: LocalDate): Rule | null {
  const n = intervalDays(interval);
  return n === null ? null : { kind: 'everyNDays', n, anchor: today };
}

/**
 * The interval a saved rule reads as (the edit form opens on it), or null when the chips cannot show it (a weekday, a
 * day of the month, a Hijri date): the form then keeps that rule until the member picks an interval.
 */
export function intervalOfRule(rule: Rule | undefined, muted: boolean): ReminderInterval | null {
  if (muted) return intervalOf('none');
  if (rule?.kind !== 'everyNDays' || rule.n < OTHER_MIN || rule.n > MAX_INTERVAL_DAYS) return null;
  const preset = INTERVAL_PRESETS.find((p) => PRESET_DAYS[p] === rule.n);
  if (preset) return intervalOf(preset);
  const months = rule.n / UNIT_DAYS.months;
  if (Number.isInteger(months)) return { choice: 'other', n: months, unit: 'months' };
  const weeks = rule.n / UNIT_DAYS.weeks;
  if (Number.isInteger(weeks)) return { choice: 'other', n: weeks, unit: 'weeks' };
  return { choice: 'other', n: rule.n, unit: 'days' };
}

/** True when both read the same: the same choice, and for «مدة أخرى» the same number and unit. */
export function sameInterval(a: ReminderInterval | null, b: ReminderInterval | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.choice !== b.choice) return false;
  return a.choice !== 'other' || (a.n === b.n && a.unit === b.unit);
}

/**
 * The words of an interval as an i18n key and, for «مدة أخرى», its count (Arabic plural forms: «كل يومين»، «كل 3
 * أيام»، «كل 11 يومًا»).
 */
export function intervalWords(interval: ReminderInterval): { key: string; count?: number } {
  if (interval.choice === 'other') return { key: `homeLayout.interval.every.${interval.unit}`, count: interval.n };
  return { key: `homeLayout.interval.choices.${interval.choice}` };
}

/**
 * What saving does with the rule: keep the saved one (an edit whose interval did not change, or «بلا تذكير» on an act
 * that has a rule), or a new rule from the interval. Null: an invalid «مدة أخرى».
 */
export function ruleToSave(args: {
  interval: ReminderInterval | null;
  initial: ReminderInterval | null;
  saved: Rule | undefined;
  today: LocalDate;
}): Rule | null {
  const { interval, initial, saved, today } = args;
  if (saved && (interval === null || sameInterval(interval, initial) || interval.choice === 'none')) return saved;
  if (interval === null) return null;
  return intervalRule(interval, today);
}

/**
 * «بلا تذكير», read the way the form saves it: a member's own act whose act switch is off (`mutedActs`, key
 * `custom:<id>`). The screens never list it as due and never say it is late.
 */
export function isSilentAct(plan: Pick<Plan, 'id' | 'habitKey'>, mutedActs: readonly string[]): boolean {
  if (!isCustomPeriodic(plan)) return false;
  const key = periodicActKeyOf(plan);
  return key !== null && mutedActs.includes(key);
}

/** The last day the act was logged, on or before `today` (its «آخر مرة»), or null when never. */
export function lastDoneOn(plan: Pick<Plan, 'log'>, today: LocalDate): LocalDate | null {
  let last: LocalDate | null = null;
  for (const [date, amount] of Object.entries(plan.log)) {
    if (amount > 0 && date <= today && (last === null || date > last)) last = date;
  }
  return last;
}

/** The words of a saved rule as an interval («كل شهر»، «كل 3 أيام»), or null when it is not one. */
export function ruleIntervalWords(rule: Rule | undefined): { key: string; count?: number } | null {
  const interval = intervalOfRule(rule, false);
  return interval ? intervalWords(interval) : null;
}
