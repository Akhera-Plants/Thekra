/**
 * What the habit screens show for one plan on one day, all from practice-core (no rules re-implemented here).
 */

import {
  orderedSlots,
  type PrayerAnchor,
  addDays,
  adherence,
  adherenceBand,
  baseAmount,
  canIncrease,
  catalogUnitMinutes,
  chosenUnitMinutes,
  createPlan,
  diffDays,
  endEbb,
  estimatedMinutes,
  isEbbOn,
  isHijriSupported,
  hasOwnTime,
  MAX_HABIT_MINUTES,
  normalize,
  nextStep,
  relapseSuggestion,
  requiredOn,
  startEbb,
  status,
  targetDaysIn,
  toHijri,
  updatePlan,
  type AdherenceBand,
  type IsoTime,
  type LocalDate,
  type LocalTime,
  type Plan,
  type PlanUnit,
  type Rule,
  type Store,
} from '@thekra/practice-core';
import type { CatalogHabit, UiLocale } from './catalog-types';
import { pick } from './catalog-types';
import { parseEstimateMinutes } from './format';
import { planDueOn } from './reminders';

/** «A month» for the adherence band: the last 30 days including today. */
export const MONTH_DAYS = 30;

export interface PlanView {
  required: number;
  done: number;
  doneToday: boolean;
  remaining: number;
  /** Days with anything logged in the month window. */
  daysDone: number;
  /** Target active days in the month window (prorated, rounded). */
  targetDays: number;
  band: AdherenceBand;
  canIncrease: boolean;
  nextAmount: number | null;
  relapse: boolean;
  relapseAmount: number;
  inEbb: boolean;
  inSeason: boolean;
}

export function planView(stored: Plan, today: LocalDate): PlanView {
  // A season whose date has passed is over (practice-core `normalize`); computed here, not written back, because
  // a season's end is derived from the date on every device (practice-core README, Store v2).
  const plan = normalize(stored, today);
  const required = requiredOn(plan, today);
  const done = plan.log[today] ?? 0;
  const from = addDays(today, -(MONTH_DAYS - 1));
  const ratio = adherence(plan, from, today);
  const start = plan.createdOn > from ? plan.createdOn : from;
  let daysDone = 0;
  for (const [d, v] of Object.entries(plan.log)) if (v > 0 && d >= start && d <= today) daysDone++;
  const inc = canIncrease(plan, today);
  const next = nextStep(plan.amount);
  const base = baseAmount(plan);
  const relapse = status(plan, today) === 'relapse';
  const relapseAmount = relapseSuggestion(base);
  return {
    required,
    done,
    doneToday: done >= required,
    remaining: Math.max(0, required - done),
    daysDone,
    targetDays: Math.max(1, Math.round(targetDaysIn(plan, start, today))),
    band: adherenceBand(ratio, diffDays(plan.createdOn, today)),
    canIncrease: inc,
    // What practice-core `increase` will set: one ladder step, capped at the ceiling.
    nextAmount: inc && next !== null ? (plan.ceiling !== undefined ? Math.min(next, plan.ceiling) : next) : null,
    // Only suggest a cut when it really is lower than today's amount.
    relapse: relapse && relapseAmount < base,
    relapseAmount,
    inEbb: isEbbOn(plan, today),
    inSeason: Boolean(plan.season && today <= plan.season.until),
  };
}

/**
 * The «عاداتي» today list: habits asked for today first (practice-core `isPlanDueOn`, the same answer as the
 * reminders), then the others, which stay loggable because anything done still counts. Store order is kept.
 */
export function splitByDue(
  plans: readonly Plan[],
  habits: readonly CatalogHabit[],
  date: LocalDate,
  hijriOffset: number,
): { due: Plan[]; notDue: Plan[] } {
  const due: Plan[] = [];
  const notDue: Plan[] = [];
  for (const p of plans) (planDueOn(p, habits, date, hijriOffset) ? due : notDue).push(p);
  return { due, notDue };
}

/**
 * «يومي ثقيل» is one day (practice-core `isEbbOn`): the switch is on when every plan is lightened for `date`, and
 * it is off again by itself the next day.
 */
export function heavyDayOn(plans: readonly Plan[], date: LocalDate): boolean {
  return plans.length > 0 && plans.every((p) => isEbbOn(p, date));
}

/**
 * Turns «يومي ثقيل» on for `date` (practice-core `startEbb` on every plan not already lightened that day) or off
 * (`endEbb` on the plans lightened that day). Goes through `updatePlan` so `updatedAt` is stamped for sync.
 */
export function setHeavyDay(store: Store, on: boolean, date: LocalDate, now?: IsoTime): Store {
  return store.plans.reduce((acc, p) => {
    const lightened = isEbbOn(p, date);
    if (on === lightened) return acc;
    return updatePlan(acc, p.id, (cur) => (on ? startEbb(cur, date, now) : endEbb(cur, now)), now);
  }, store);
}

export type Distance = 'far' | 'near';

/** The start amount: the catalog's reviewed unit for this habit, else practice-core's `startSuggestion`. */
export function startAmount(habit: CatalogHabit, distance: Distance, fallback: (d: Distance) => number): number {
  const v = habit.start?.[distance];
  return typeof v === 'number' && v > 0 ? v : fallback(distance);
}

/** What is wrong with a typed «وقتها المتوقع»: empty or zero, or past {@link MAX_HABIT_MINUTES} (owner round 8, W2). */
export type EstimateProblem = 'required' | 'tooMuch';

/**
 * «وقتها المتوقع» of «أضف» (owner 2026-12-21), for a habit with a time of its own (practice-core `hasOwnTime`; owner
 * round 8, W4 and W8): the catalog's estimate for `amount` in minutes, what is wrong with the typed minutes, and the new
 * plan's minutes a unit (`typed` null: the estimate as offered). A habit without a time of its own has none of them.
 */
export function setupEstimate(
  habit: CatalogHabit,
  amount: number,
  typed: string | null,
): { estimate: number; problem: EstimateProblem | null; unitMinutes: number | undefined } {
  if (!hasOwnTime(habit)) return { estimate: 0, problem: null, unitMinutes: undefined };
  const minutes = typed === null ? null : parseEstimateMinutes(typed);
  const problem = minutes === null ? null : minutes === 0 ? 'required' : minutes > MAX_HABIT_MINUTES ? 'tooMuch' : null;
  return {
    estimate: estimatedMinutes(habit.unit, catalogUnitMinutes(habit.unitSeconds), amount),
    problem,
    unitMinutes: chosenUnitMinutes(habit.unit, habit.unitSeconds, problem ? null : minutes, amount),
  };
}

export function planFromHabit(args: {
  id: string;
  habit: CatalogHabit;
  amount: number;
  /** Fixed times and/or prayer anchors («after-fajr»…). */
  slots: (LocalTime | PrayerAnchor)[];
  activeDaysPerWeek: number;
  rule: Rule;
  today: LocalDate;
  locale: UiLocale;
  /** The minutes one unit takes (practice-core `chosenUnitMinutes`), when the habit takes time of its own. */
  unitMinutes?: number;
}): Plan {
  const { habit } = args;
  return createPlan({
    id: args.id,
    habitKey: habit.key,
    rule: args.rule,
    deedSlug: habit.deed,
    title: pick(habit, 'title', args.locale),
    unit: habit.unit,
    amount: args.amount,
    ...(habit.ceiling !== undefined ? { ceiling: habit.ceiling } : {}),
    activeDaysPerWeek: args.activeDaysPerWeek,
    ...orderedSlots(args.slots),
    ...(args.unitMinutes !== undefined ? { unitMinutes: args.unitMinutes } : {}),
    createdOn: args.today,
  });
}

/**
 * Last day of the current Ramadan for «وضع رمضان», or null when today is not in Ramadan (owner, 2026-11-01: turning
 * Ramadan on outside Ramadan makes no sense; as on the website). Umm al-Qura with the user's offset; null too when the
 * runtime lacks Umm al-Qura.
 */
export function ramadanSeasonUntil(today: LocalDate, hijriOffset: number): LocalDate | null {
  if (!isHijriSupported()) return null;
  try {
    if (toHijri(today, hijriOffset).month !== 9) return null;
    let d = today;
    while (toHijri(addDays(d, 1), hijriOffset).month === 9) d = addDays(d, 1);
    return d;
  } catch {
    return null;
  }
}

/** «وضع رمضان» shows in Ramadan, and outside it only while a season is still running (so it can be ended). */
export function showRamadanBlock(ramadanUntil: LocalDate | null, seasonActive: boolean): boolean {
  return ramadanUntil !== null || seasonActive;
}

/** One ladder step up for the season, capped at the plan's ceiling. */
export function seasonAmount(plan: Plan): number {
  const base = baseAmount(plan);
  const next = nextStep(base) ?? base;
  return plan.ceiling !== undefined ? Math.max(base, Math.min(next, plan.ceiling)) : next;
}

/** Minutes move by this much on the «صحّح السجل» stepper (by 1 below it). */
const MINUTES_STEP = 5;

/**
 * The next amount on the «صحّح السجل» stepper: minutes by 5 (snapping to the 5-minute marks, by 1 under 5), counts
 * and times by 1. Never below 0 nor above `max`.
 */
export function fixLogStep(amount: number, unit: PlanUnit, direction: 1 | -1, max: number): number {
  let next: number;
  if (unit !== 'minutes') next = amount + direction;
  else if (direction > 0) next = amount < MINUTES_STEP ? amount + 1 : (Math.floor(amount / MINUTES_STEP) + 1) * MINUTES_STEP;
  else next = amount <= MINUTES_STEP ? amount - 1 : (Math.ceil(amount / MINUTES_STEP) - 1) * MINUTES_STEP;
  return Math.min(max, Math.max(0, next));
}

/** Applies a change to every plan through practice-core `updatePlan` (it stamps versions for sync); null = unchanged. */
export function eachPlan(s: Store, change: (p: Plan) => Plan | null): Store {
  return s.plans.reduce((acc, p) => {
    const next = change(p);
    return next ? updatePlan(acc, p.id, () => next) : acc;
  }, s);
}
