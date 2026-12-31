/**
 * «سجلّي» streak («المداومة», owner decision 2026-10-31, replacing the earlier "no streaks" rule): the run of
 * complete days, with mercy (redesign §3):
 *
 * - A day is complete when every plan it asks for ({@link planAsksOn}, with the same `defaultRuleOf` and
 *   `hijriOffset` as the agenda and the reminders) has something logged that counts ({@link countsOn}).
 * - «يومي ثقيل»: on a day with an ebb ({@link isEbbOn}) the minimum counts: anything at all logged completes it.
 * - A day that asks for nothing is skipped: it neither breaks the run nor adds to it. A paused plan asks for nothing
 *   while paused, so it never enters the streak.
 * - «عذر» (sick or travelling, `settings.excusedDays`; round 6 «حال يومي» `sick` / `travel`): the day is skipped too;
 *   «انشغالات طارئة» (`busy`) counts like «يومي ثقيل».
 * - One window for a day (owner, 2026-12-22, in place of «قضاء» until noon): a past day is entered or changed up to
 *   `MethodConfig.graceDays` days later ({@link isDayEditable}), as for the record and «منهجية الزلّات». Until then a day
 *   with no answer is still open and does not end the run; an explicit «لم أفعل» ends it at once. Any amount counts,
 *   whenever it was entered: days logged late under the old rule count too. An act done after its day is `make-up.ts`.
 * - Today counts only once complete; until then the current streak is the run that ended yesterday.
 *
 * Only habit plans count, and never people's rights (`isPeopleRight`: not measured). Relatives and the private program
 * never enter a streak (the program stays generic), and neither do periodic acts (owner, 2026-11-01: they are
 * reminders, not habits): pass the same {@link StreakOptions.isPeriodicAct} as to `limits`.
 * Pure; the store is not changed.
 */
import { addDays, diffDays, maxDate, type IsoTime, type LocalDate } from './dates.js';
import { planAsksOn, type PlanDayOptions } from './agenda.js';
import { correctLog, isEbbOn, isPeopleRight, logDone, type Plan } from './plan.js';
import { isExcused, type Store } from './storage.js';
import { withCustomPeriodic } from './periodic.js';
import { methodConfig, type MethodConfig } from './method-config.js';

/** How one day stands for the streak. */
export type StreakDay = 'complete' | 'incomplete' | 'skipped';

export interface StreakOptions extends PlanDayOptions {
  /** True for a plan from a periodic template (catalog `kind: periodic`): it never enters the streak. */
  isPeriodicAct?: (plan: Plan) => boolean;
  /** Asks about the day itself, not the streak: people's rights count too (the evening reminder, `notify.ts`). */
  withPeopleRights?: true;
  config?: MethodConfig;
}

/** True while `date` can still be entered or changed: today, or a past day inside the grace days. */
export function isDayEditable(date: LocalDate, today: LocalDate, config: MethodConfig = methodConfig()): boolean {
  const age = diffDays(date, today);
  return age >= 0 && age <= config.graceDays;
}

/** True for a past day a habit asked for that has no answer yet (neither an amount nor «لم أفعل») and can still get one. */
export function isUnanswered(plan: Plan, date: LocalDate, today: LocalDate, config: MethodConfig = methodConfig()): boolean {
  if (plan.unit === 'slips' ? plan.slips?.[date] !== undefined : (plan.log[date] ?? 0) > 0 || plan.logCorrectedAt?.[date] !== undefined) return false;
  return isDayEditable(date, today, config);
}

/**
 * Logs `amount` on `date`: a plain add (`logDone`) for today or on a day that already holds an amount; an empty past day
 * is entered as a correction stamped `nowIso`, so it wins over an earlier «لم أفعل». Use for every log of a past day.
 */
export function logForDay(plan: Plan, date: LocalDate, amount: number, today: LocalDate, nowIso: IsoTime = new Date().toISOString()): Plan {
  if (date === today || (plan.log[date] ?? 0) > 0) return logDone(plan, date, amount);
  return correctLog(plan, date, amount, nowIso);
}

/** True when the plan's log on `date` counts for the streak: any amount. */
export function countsOn(plan: Plan, date: LocalDate): boolean {
  return (plan.log[date] ?? 0) > 0;
}

/** Whether `date` is complete, incomplete, or asks for nothing (skipped; also an excused day). */
export function streakDay(store: Store, date: LocalDate, opts: StreakOptions = {}): StreakDay {
  if (isExcused(store, date)) return 'skipped';
  const habits = streakPlans(store, opts);
  const asked = habits.filter((p) => planAsksOn(p, date, opts));
  if (asked.length === 0) return 'skipped';
  // «يومي ثقيل» (a plan ebb) or «انشغالات طارئة» (round 6 `busy`): the minimum counts, anything logged completes the day.
  if (asked.some((p) => isEbbOn(p, date)) || store.settings.dayStates?.some((e) => e.date === date && e.state === 'busy')) {
    return asked.some((p) => countsOn(p, date)) ? 'complete' : 'incomplete';
  }
  return asked.every((p) => countsOn(p, date)) ? 'complete' : 'incomplete';
}

/** The plans that may enter the streak: every plan but the periodic acts and people's rights. */
function streakPlans(store: Store, opts: StreakOptions): Plan[] {
  const periodic = withCustomPeriodic(opts.isPeriodicAct);
  return store.plans.filter((p) => !periodic(p) && (opts.withPeopleRights || !isPeopleRight(p)));
}

/** The streak never reads further back than this many days (about ten years): a bad `createdOn` costs nothing. */
export const STREAK_HORIZON_DAYS = 3650;

/**
 * The first day any habit plan exists, or null without one: nothing before it can be asked. Never earlier than
 * {@link STREAK_HORIZON_DAYS} before `today`.
 */
function firstPlanDay(store: Store, today: LocalDate, opts: StreakOptions): LocalDate | null {
  let first: LocalDate | null = null;
  for (const p of streakPlans(store, opts)) if (first === null || p.createdOn < first) first = p.createdOn;
  return first === null ? null : maxDate(first, addDays(today, -STREAK_HORIZON_DAYS));
}

/** An incomplete day that may still be completed: today, or a past day whose missing habits are all unanswered. */
function isOpenDay(store: Store, date: LocalDate, today: LocalDate, opts: StreakOptions): boolean {
  if (date === today) return true;
  return streakPlans(store, opts).every((p) => !planAsksOn(p, date, opts) || countsOn(p, date) || isUnanswered(p, date, today, opts.config));
}

/** Complete days in a row up to `today` (an open day does not break it; skipped and excused days pass through). */
export function currentStreak(store: Store, today: LocalDate, opts: StreakOptions = {}): number {
  const first = firstPlanDay(store, today, opts);
  if (first === null) return 0;
  let count = 0;
  for (let d = today; d >= first; d = addDays(d, -1)) {
    const day = streakDay(store, d, opts);
    if (day === 'complete') count++;
    else if (day === 'incomplete' && !isOpenDay(store, d, today, opts)) break;
  }
  return count;
}

/** The longest run of complete days from the first plan up to `today` (an open day does not end a run). */
export function longestStreak(store: Store, today: LocalDate, opts: StreakOptions = {}): number {
  const first = firstPlanDay(store, today, opts);
  if (first === null || first > today) return 0;
  let best = 0;
  let run = 0;
  for (let d = first; d <= today; d = addDays(d, 1)) {
    const day = streakDay(store, d, opts);
    if (day === 'complete') best = Math.max(best, ++run);
    else if (day === 'incomplete' && !isOpenDay(store, d, today, opts)) run = 0;
  }
  return best;
}

/**
 * How the streak is shown, never 0 as a failure: `current` while there is a run; `fresh` (start again today, with the
 * longest run) when the run is 0 but there was one before; `none` before any complete day.
 */
export type StreakDisplay = { kind: 'current'; current: number; longest: number } | { kind: 'fresh'; longest: number } | { kind: 'none' };

export function streakDisplay(current: number, longest: number): StreakDisplay {
  if (current > 0) return { kind: 'current', current, longest: Math.max(current, longest) };
  return longest > 0 ? { kind: 'fresh', longest } : { kind: 'none' };
}
