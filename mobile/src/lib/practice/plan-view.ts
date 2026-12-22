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
  isDailyPlan,
  LADDER,
  MAX_DAY_SLIPS,
  suggestedTarget,
  isEbbOn,
  newMethod,
  isHijriSupported,
  hasOwnTime,
  MAX_HABIT_MINUTES,
  minimumOf,
  normalize,
  nextStep,
  planScheduleIn,
  relapseSuggestionFor,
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
  type PlanDayOptions,
  type PlanUnit,
  type RakahCount,
  type Rule,
  type Store,
} from '@thekra/practice-core';
import type { CatalogHabit, UiLocale } from './catalog-types';
import { pick } from './catalog-types';
import { parseEstimateMinutes, toWesternDigits } from './format';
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

/**
 * `scope`: the store and the plan days (`usePlanDays`), so the relapse and the month band count the days the habit
 * really asks: its catalog rule, the Hijri offset and the excused days (practice-core `planScheduleIn`).
 */
export function planView(stored: Plan, today: LocalDate, scope?: { store: Pick<Store, 'settings'>; planDays: PlanDayOptions }): PlanView {
  // A season whose date has passed is over (practice-core `normalize`); computed here, not written back, because
  // a season's end is derived from the date on every device (practice-core README, Store v2).
  const plan = normalize(stored, today);
  const asked = scope ? planScheduleIn(scope.store, plan, scope.planDays) : {};
  const required = requiredOn(plan, today);
  const done = plan.log[today] ?? 0;
  const from = addDays(today, -(MONTH_DAYS - 1));
  const ratio = adherence(plan, from, today, [], asked);
  const start = plan.createdOn > from ? plan.createdOn : from;
  let daysDone = 0;
  for (const [d, v] of Object.entries(plan.log)) if (v > 0 && d >= start && d <= today) daysDone++;
  const inc = canIncrease(plan, today);
  const next = nextStep(plan.amount);
  const base = baseAmount(plan);
  // A method habit's relapse is practice-core `runStatus` (the relapse sheet); the old 7-day rule is for the others.
  // Offered only when it lowers the plan and keeps its «القدر الأدنى» (round 9, ش-4).
  const relapseAmount = relapseSuggestionFor(plan);
  const relapse = !plan.method && status(plan, today, asked) === 'relapse' && relapseAmount < base;
  return {
    required,
    done,
    doneToday: done >= required,
    remaining: Math.max(0, required - done),
    daysDone,
    targetDays: Math.max(1, Math.round(targetDaysIn(plan, start, today, asked))),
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
  /** «منهجية الزلّات»: «عددك الآن», and for a habit of slips the near target. */
  current?: number;
  target?: number;
}): Plan {
  const { habit } = args;
  if (habit.slips) {
    return createPlan({
      id: args.id,
      habitKey: habit.key,
      deedSlug: habit.deed,
      title: pick(habit, 'title', args.locale),
      unit: 'slips',
      amount: 1,
      activeDaysPerWeek: 7,
      ...orderedSlots(args.slots),
      createdOn: args.today,
      method: newMethod(args.today, { current: args.current ?? 0, target: args.target ?? 0 }),
    });
  }
  const plan = createPlan({
    id: args.id,
    habitKey: habit.key,
    rule: args.rule,
    deedSlug: habit.deed,
    title: pick(habit, 'title', args.locale),
    unit: habit.unit,
    amount: args.amount,
    ...(habit.ceiling !== undefined ? { ceiling: habit.ceiling } : {}),
    activeDaysPerWeek: args.activeDaysPerWeek,
    ...orderedSlots(args.slots, habit.window),
    ...(args.unitMinutes !== undefined ? { unitMinutes: args.unitMinutes } : {}),
    createdOn: args.today,
  });
  if (habit.kind === 'periodic' || !isDailyPlan(plan, habit.defaultRule)) return plan;
  return { ...plan, method: newMethod(args.today, args.current !== undefined ? { current: args.current } : {}) };
}

/**
 * «منهجية الزلّات»: a habit the method applies to once added: not a periodic act, and asked every day by default (a
 * habit of slips always). «أضف» asks it «عددك الآن» and «هدفك» instead of far / near.
 */
export function isMethodHabit(habit: CatalogHabit | undefined): boolean {
  if (!habit || habit.kind === 'periodic') return false;
  return habit.slips !== undefined || habit.defaultRule.kind === 'daily';
}

/** What «القدر» of «أضف» has to say about the method's numbers (see {@link methodDraft}). */
export interface MethodDraft {
  /** A daily act of worship that asks «عددك الآن» and «هدفك». */
  worship: boolean;
  /** For `planFromHabit`. */
  counts: { current?: number; target?: number };
  /** The near target as shown: typed, or half the count (practice-core `suggestedTarget`). */
  shownTarget: string;
  problem: 'currentRequired' | 'targetBelow' | null;
}

/**
 * «منهجية الزلّات» in «أضف»: `current` and `target` as typed or chosen (null: left as offered). A sin needs its count now,
 * and a near target below it; an act of worship's target is the plan's amount, and its count may be «لا أفعلها».
 */
export function methodDraft(habit: CatalogHabit | undefined, current: string | null, target: string | null): MethodDraft {
  const worship = isMethodHabit(habit) && !habit?.slips && !habit?.generic && (habit?.ceiling ?? LADDER.at(-1) ?? 1) > 1;
  const whole = (text: string) => (/^\d+$/.test(toWesternDigits(text).trim()) ? Number(toWesternDigits(text).trim()) : undefined);
  const count = current === null ? undefined : whole(current);
  if (!habit?.slips) return { worship, counts: count !== undefined ? { current: count } : {}, shownTarget: '', problem: null };
  // A sin that wrongs people: the target is 0 from the first day, whatever was typed (round 9, م1).
  const category = habit.slips.category;
  const typed = category === 'haqq_ibad' ? null : target;
  const near = typed === null ? (count !== undefined ? suggestedTarget(count, undefined, category) : undefined) : whole(typed);
  const problem = count === undefined || count > MAX_DAY_SLIPS ? 'currentRequired' : count > 0 && (near === undefined || near >= count) ? 'targetBelow' : null;
  return { worship, counts: { current: count ?? 0, target: near ?? 0 }, shownTarget: typed ?? (near !== undefined ? String(near) : ''), problem };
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

/** «القدر الأدنى» says something only when it is below the habit's amount: «ركعتان · القدر الأدنى: ركعتان» repeats it (round 9 ت-18). */
export function showsMinimum(plan: Plan): boolean {
  return minimumOf(plan) < baseAmount(plan);
}

/**
 * «+1» and «قدر عملته» on the habit page: not for a prayer counted in rak'ahs, whose unit is a pair while its amount reads
 * in rak'ahs (the rule of the inline counter, practice-core `showsInlineCounter`; round 9 ت-8). It is done whole.
 */
export function logsInParts(rakah: RakahCount | undefined): boolean {
  return rakah === undefined;
}
