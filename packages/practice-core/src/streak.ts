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
 * - «قضاء»: a day may be made up until noon of the next day ({@link makeUpDeadline}). Until then an incomplete
 *   yesterday does not end the run (it is still open, like today). A log written after that (a correction stamped
 *   later, `logCorrectedAt`) is kept in the record but does not count for the streak. Plain `logDone` has no time:
 *   the clients offer it only for today and, before noon, yesterday ({@link canMakeUp}); later fixes go through
 *   `correctLog` (see {@link logForDay}).
 * - Today counts only once complete; until then the current streak is the run that ended yesterday.
 *
 * Only habit plans count. Relatives and the private program never enter a streak (the program stays generic), and
 * neither do periodic acts (owner, 2026-11-01: they are reminders, not habits): pass the same
 * {@link StreakOptions.isPeriodicAct} as to `limits`.
 * Pure; the store is not changed.
 */
import { addDays, isoMillis, maxDate, parseDate, type IsoTime, type LocalDate } from './dates.js';
import { planAsksOn, type PlanDayOptions } from './agenda.js';
import { correctLog, isEbbOn, logDone, type Plan } from './plan.js';
import { isExcused, type Store } from './storage.js';
import { withCustomPeriodic } from './periodic.js';

/** Local hour of the next day until which a day can be made up («قضاء»; Dhuhr when prayer times are unknown). */
export const MAKE_UP_HOUR = 12;

/** How one day stands for the streak. */
export type StreakDay = 'complete' | 'incomplete' | 'skipped';

export interface StreakOptions extends PlanDayOptions {
  /** True for a plan from a periodic template (catalog `kind: periodic`): it never enters the streak. */
  isPeriodicAct?: (plan: Plan) => boolean;
  /** The current time in milliseconds (default `Date.now()`): decides whether yesterday can still be made up. */
  now?: number;
  /**
   * The end of the make-up window of `date` in milliseconds. Default {@link makeUpDeadline} in the runtime's time
   * zone (the user's device).
   */
  deadlineOf?: (date: LocalDate) => number;
}

/** Noon (local time of the runtime) of the day after `date`, in milliseconds: the end of its «قضاء» window. */
export function makeUpDeadline(date: LocalDate, hour = MAKE_UP_HOUR): number {
  const { year, month, day } = parseDate(date);
  return new Date(year, month - 1, day + 1, hour, 0, 0, 0).getTime();
}

/** True while `date` can still be logged for the streak at `now`: today, or yesterday before its deadline. */
export function canMakeUp(date: LocalDate, today: LocalDate, now: number = Date.now(), deadlineOf = makeUpDeadline): boolean {
  if (date === today) return true;
  return date === addDays(today, -1) && now < deadlineOf(date);
}

/**
 * Logs `amount` on `date` the way the streak expects: a plain add (`logDone`) inside the make-up window, or on a day
 * that already holds an amount (more on a day already done keeps it counting, round 9 ش-1); otherwise a correction
 * stamped `nowIso` (an empty day filled late is kept in the record; the streak ignores it). Use for every log of a past
 * day.
 */
export function logForDay(
  plan: Plan,
  date: LocalDate,
  amount: number,
  today: LocalDate,
  nowIso: IsoTime = new Date().toISOString(),
  deadlineOf = makeUpDeadline,
): Plan {
  if (canMakeUp(date, today, isoMillis(nowIso), deadlineOf) || (plan.log[date] ?? 0) > 0) return logDone(plan, date, amount);
  return correctLog(plan, date, amount, nowIso);
}

/** True when the plan's log on `date` counts for the streak: above 0 and written before the make-up deadline. */
export function countsOn(plan: Plan, date: LocalDate, deadlineOf: (date: LocalDate) => number = makeUpDeadline): boolean {
  if ((plan.log[date] ?? 0) <= 0) return false;
  const corrected = plan.logCorrectedAt?.[date];
  return corrected === undefined || isoMillis(corrected) <= deadlineOf(date);
}

/** Whether `date` is complete, incomplete, or asks for nothing (skipped; also an excused day). */
export function streakDay(store: Store, date: LocalDate, opts: StreakOptions = {}): StreakDay {
  if (isExcused(store, date)) return 'skipped';
  const habits = streakPlans(store, opts);
  const asked = habits.filter((p) => planAsksOn(p, date, opts));
  if (asked.length === 0) return 'skipped';
  const deadlineOf = opts.deadlineOf ?? makeUpDeadline;
  // «يومي ثقيل» (a plan ebb) or «انشغالات طارئة» (round 6 `busy`): the minimum counts, anything logged completes the day.
  if (asked.some((p) => isEbbOn(p, date)) || store.settings.dayStates?.some((e) => e.date === date && e.state === 'busy')) {
    return asked.some((p) => countsOn(p, date, deadlineOf)) ? 'complete' : 'incomplete';
  }
  return asked.every((p) => countsOn(p, date, deadlineOf)) ? 'complete' : 'incomplete';
}

/** The plans that may enter the streak: every plan but the periodic acts. */
function streakPlans(store: Store, opts: StreakOptions): Plan[] {
  const periodic = withCustomPeriodic(opts.isPeriodicAct);
  return store.plans.filter((p) => !periodic(p));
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

/** An incomplete day that may still be completed: today, or yesterday inside its make-up window. */
function isOpenDay(date: LocalDate, today: LocalDate, opts: StreakOptions): boolean {
  return canMakeUp(date, today, opts.now ?? Date.now(), opts.deadlineOf ?? makeUpDeadline);
}

/** Complete days in a row up to `today` (an open day does not break it; skipped and excused days pass through). */
export function currentStreak(store: Store, today: LocalDate, opts: StreakOptions = {}): number {
  const first = firstPlanDay(store, today, opts);
  if (first === null) return 0;
  let count = 0;
  for (let d = today; d >= first; d = addDays(d, -1)) {
    const day = streakDay(store, d, opts);
    if (day === 'complete') count++;
    else if (day === 'incomplete' && !isOpenDay(d, today, opts)) break;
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
    else if (day === 'incomplete' && !isOpenDay(d, today, opts)) run = 0;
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
