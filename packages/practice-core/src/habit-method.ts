/**
 * «منهجية الزلّات والمحطات» (owner decisions 2026-12-21; the lecture in docs/research/anas-sheikh-akrim/): the ONE place
 * that judges a daily habit. The website, the app, the garden, the limits and the reminders read it; none judges a day
 * on its own. The numbers come from `method-config.ts` (defaults there, the owner's values from the server).
 *
 * - **Which habits:** daily ones ({@link isDailyPlan}): acts of worship, and the daily habits of leaving a sin (`slips`
 *   plans). A habit that is not daily keeps its old rules and never gets a method.
 * - **A day** ({@link methodDay}): an act of worship is `kept` at its amount, `minimum` at its «القدر الأدنى» (a hard day:
 *   it counts, it is no slip), `extra` above the amount of a season, and a `slip` below the minimum. A sin habit is
 *   `kept` when the day's slips stay within the near target, else a `slip`. A day left empty is `open` while it can still
 *   be filled ({@link MethodConfig.graceDays}), then a slip. An excused day keeps an act of worship safe (`excuse`: a
 *   flower, no milestone step), only for a member who did the habit before; a sin has no excuse. The hadith of the
 *   excused day (Bukhari 2996: «إذا مرض العبد أو سافر كتب له مثل ما كان يعمل مقيما صحيحا») is about illness and travel
 *   only. A day of a legal bar (`shari`, such as menstruation) is no slip either, and the acts it bars are not asked at
 *   all ({@link isBarredOnDay}); it promises nothing.
 * - **A relapse** ({@link runStatus}): {@link MethodConfig.consecutiveSlips} slip days in a row, or more slip days than a
 *   30-day window holds (windows counted from the run's first day: 1–30, 31–60…; the first is the lenient one). A day
 *   still open never makes a relapse, and no day before {@link HabitMethod.from} is a slip (no relapse back in time for a
 *   habit that took the method on the day of the update; its milestones count from its old log).
 * - **Milestones:** performed days of the run (a slip day neither breaks nor adds), 30 «سلوك», 70 «عادة», past 90 the
 *   habit leaves the limits. Never announced while a day of it is still open. Encouragement, not a certificate.
 * - **After a relapse** ({@link restartRun}): the reason is asked, a 50–80% cut is offered ({@link reductionChoices}), the
 *   run is archived (never deleted, its performed days kept) and a new one starts. Any change of the amount other than a
 *   step up after the first milestone also starts a new run.
 *
 * - **People's rights** (`isPeopleRight`): a day is kept or not, and nothing is counted over days: no run, no relapse, no
 *   milestone ({@link runStatus} and {@link programRunStatus} give null).
 *
 * Pure, apart from {@link methodConfig} (the numbers in force). Plans are never mutated.
 */
import { addDays, diffDays, isValidDate, maxDate, nowIso, type IsoTime, type LocalDate } from './dates.js';
import { planAsksOn, type PlanDayOptions } from './agenda.js';
import {
  baseAmount,
  correctLog,
  isPausedOn,
  isPeopleRight,
  isPerformedDay,
  minimumOf,
  peopleRightDay,
  performedDays,
  MAX_DAY_SLIPS,
  MAX_METHOD_RUNS,
  RELAPSE_REASONS,
  validatePlan,
  type HabitMethod,
  type MethodRun,
  type MethodSeason,
  type Plan,
  type RelapseReason,
} from './plan.js';
import type { Rule } from './rules.js';
import { isExcused, updatePlan, type Store } from './storage.js';
import { isBarredOnDay } from './day-state.js';
import { lastMilestone, methodConfig, type MethodConfig } from './method-config.js';
import type { CheckIn, SinProgram } from './sin-program.js';

export type MethodDay = 'kept' | 'minimum' | 'extra' | 'excuse' | 'slip' | 'open' | 'none';

export interface MethodOptions extends PlanDayOptions {
  config?: MethodConfig;
}

export function isSlipsPlan(plan: Pick<Plan, 'unit'>): boolean {
  return plan.unit === 'slips';
}

/**
 * «القدر الأدنى» in the habit's head: only below the habit's amount («ركعتان · القدر الأدنى: ركعتان» repeats it,
 * round 9 ت-18), never on a sin habit. A periodic act (a reminder, no minimum) is left out by the caller, which knows
 * the catalog. One rule for the site and the app (cycle 2, ر3).
 */
export function showsMinimum(plan: Plan): boolean {
  return !isSlipsPlan(plan) && minimumOf(plan) < baseAmount(plan);
}

/**
 * The line that says a day's slips (more than 0) against the near target, the same key on the web and the app:
 * `count` within the target («اليوم: 2 من 3 أو أقل»), `countOver` above it, `countZero` for a target of 0, which has
 * no «من 0» (owner rule: no zero without meaning).
 */
export function slipsCountKey(slips: number, target: number): 'count' | 'countOver' | 'countZero' {
  if (target <= 0) return 'countZero';
  return slips > target ? 'countOver' : 'count';
}

/**
 * True for a habit asked every day: a `slips` plan, or a plan whose rule (its own, else the catalog's) is daily or
 * absent and that is kept all seven days of the week. A daily rule with fewer active days (الضحى three days a week)
 * is not daily: the method would make its four other days slips (م18).
 */
export function isDailyPlan(plan: Plan, fallback?: Rule): boolean {
  if (isSlipsPlan(plan)) return true;
  const rule = plan.rule ?? fallback;
  return (rule === undefined || rule.kind === 'daily') && plan.activeDaysPerWeek === 7;
}

/** The method of a habit created on `createdOn` (the wizard's answers: the count now; a sin's `target` is 0). */
export function newMethod(createdOn: LocalDate, input: { current?: number; target?: number } = {}): HabitMethod {
  const out: HabitMethod = { from: createdOn, runFrom: createdOn };
  if (input.current !== undefined) out.current = input.current;
  if (input.target !== undefined) out.target = input.target;
  return out;
}

/**
 * An existing daily habit takes the method on `today` (the update): slips are judged from today, its run (and so its
 * milestones) counts from its progress start, and its «القدر الأدنى» is fixed at what it asks today, so a later step up
 * never turns past days into slips. Other plans come back unchanged.
 */
export function adoptMethod(plan: Plan, today: LocalDate, fallback?: Rule, now: IsoTime = nowIso()): Plan {
  if (plan.method || !isDailyPlan(plan, fallback)) return plan;
  const runFrom = plan.restartedOn !== undefined && plan.restartedOn > plan.createdOn ? plan.restartedOn : plan.createdOn;
  const next: Plan = { ...plan, method: { from: maxDate(today, plan.createdOn), runFrom }, updatedAt: now };
  if (next.minimum === undefined) next.minimum = minimumOf(plan);
  return validatePlan(next) === null ? next : plan;
}

/** {@link adoptMethod} for every habit of the store that is not a periodic act, and {@link adoptProgramMethod} for every program. The store is returned as is when none changes. */
export function adoptMethodAll(
  store: Store,
  today: LocalDate,
  opts: {
    isPeriodicAct?: (plan: Plan) => boolean;
    defaultRuleOf?: (plan: Plan) => Rule | undefined;
    /** A program whose sin is not counted by slips (`sinCountsSlips`) keeps no count. Absent: every program counts. */
    countsSlips?: (program: SinProgram) => boolean;
  } = {},
  now: IsoTime = nowIso(),
): Store {
  let next = store;
  for (const plan of store.plans) {
    if (opts.isPeriodicAct?.(plan)) continue;
    const adopted = adoptMethod(plan, today, opts.defaultRuleOf?.(plan), now);
    if (adopted !== plan) next = updatePlan(next, plan.id, () => adopted, now);
  }
  const programs = store.programs.map((program) => (opts.countsSlips?.(program) === false ? program : adoptProgramMethod(program, today)));
  if (programs.some((program, i) => program !== store.programs[i])) next = { ...next, programs };
  return next;
}

function seasonOn(plan: Plan, date: LocalDate): MethodSeason | undefined {
  const recorded = plan.method?.seasons?.find((x) => date >= x.from && date <= x.until);
  if (recorded) return recorded;
  return plan.season && date <= plan.season.until ? { from: date, until: plan.season.until, amount: plan.season.amount } : undefined;
}

/** An excused day saves an act of worship only for a member who did it before that day. */
function excusedFor(store: Pick<Store, 'settings'>, plan: Plan, date: LocalDate): boolean {
  if (isSlipsPlan(plan) || !isExcused(store, date)) return false;
  return Object.entries(plan.log).some(([d, v]) => v > 0 && d < date);
}

/** How one day of a method habit stands (see the rules at the top). `none`: not judged (before the run, paused, future…). */
export function methodDay(store: Pick<Store, 'settings'>, plan: Plan, date: LocalDate, today: LocalDate, opts: MethodOptions = {}): MethodDay {
  const m = plan.method;
  if (!m || !isValidDate(date) || date > today || date < m.runFrom || !planAsksOn(plan, date, opts) || isBarredOnDay(store, plan, date)) return 'none';
  const cfg = opts.config ?? methodConfig();
  const judged = date >= m.from;
  const amount = plan.log[date] ?? 0;
  const marked = plan.logCorrectedAt?.[date] !== undefined;
  if (isPeopleRight(plan) && peopleRightDay(plan, date) === 'happened') return 'slip';
  if (amount > 0) {
    if (isSlipsPlan(plan) || !judged) return 'kept';
    const season = seasonOn(plan, date);
    if (season && season.amount > baseAmount(plan) && amount >= season.amount) return 'extra';
    if (amount >= baseAmount(plan)) return 'kept';
    if (amount >= minimumOf(plan)) return 'minimum';
    return excusedFor(store, plan, date) ? 'excuse' : 'slip';
  }
  // A habit of slips is entered by its count: a day whose count was taken back waits like one never entered.
  const slipsPlan = isSlipsPlan(plan);
  if (slipsPlan && plan.slips?.[date] !== undefined) return 'slip';
  if (excusedFor(store, plan, date)) return 'excuse';
  if (!judged) return 'none';
  if (marked && !slipsPlan) return 'slip';
  return diffDays(date, today) <= cfg.graceDays ? 'open' : 'slip';
}

/** Days that count as performed: the milestone steps. */
export function isPerformed(day: MethodDay): boolean {
  return day === 'kept' || day === 'minimum' || day === 'extra';
}

export interface MethodMilestone {
  /** The highest milestone reached in the run, or null. */
  reached: number | null;
  /** The day it was reached. */
  reachedOn: LocalDate | null;
  /** The next one, or null past the last. */
  next: number | null;
  /** True while a day of the run is still open: no milestone is announced until every day is entered. */
  held: boolean;
}

export interface MethodWindow {
  /** 0 for the run's first 30 days. */
  index: number;
  from: LocalDate;
  to: LocalDate;
  slips: number;
  /** The slip days it holds before a relapse. */
  limit: number;
  /** «القدر الأدنى» days in it. */
  minimumDays: number;
}

export interface RunStatus {
  from: LocalDate;
  /** Performed days of the run up to today. */
  performed: number;
  milestone: MethodMilestone;
  window: MethodWindow;
  /** Slip days in a row up to today (open and excused days end a row; days not asked pass through). */
  consecutive: number;
  /** The first day of the run that made a relapse, or null. */
  relapse: { on: LocalDate; cause: 'consecutive' | 'window' } | null;
  /** Past the last milestone: the habit no longer holds a place in the limits. */
  settled: boolean;
  /** True when the window's «القدر الأدنى» days are above {@link MethodConfig.minimumDaysNotice}. */
  manyMinimumDays: boolean;
}

/** The current run of a method habit up to `today`, or null for a plan without a method and for people's rights. */
export function runStatus(store: Pick<Store, 'settings'>, plan: Plan, today: LocalDate, opts: MethodOptions = {}): RunStatus | null {
  const m = plan.method;
  if (!m || isPeopleRight(plan)) return null;
  const config = opts.config ?? methodConfig();
  return judgeRun(m.runFrom, today, config, (d) => {
    const day = methodDay(store, plan, d, today, { ...opts, config });
    return { day, performed: isPerformedFor(plan, d, day) };
  });
}

/**
 * The rules of a run (see the top of the file), over the days `dayOf` judges: shared by the habits and the «تخفّف»
 * programs, so neither judges a relapse or a milestone on its own.
 */
function judgeRun(runFrom: LocalDate, today: LocalDate, cfg: MethodConfig, dayOf: (date: LocalDate) => { day: MethodDay; performed: boolean }): RunStatus {
  const limitOf = (index: number) => (index === 0 ? cfg.firstWindowSlips : cfg.windowSlips);
  const todayIndex = Math.max(0, Math.floor(diffDays(runFrom, today) / cfg.windowDays));
  const slipsBy = new Map<number, number>();
  let performed = 0;
  let reachedOn: LocalDate | null = null;
  let reached: number | null = null;
  let held = false;
  let consecutive = 0;
  let minimumDays = 0;
  let relapse: RunStatus['relapse'] = null;
  for (let d = runFrom; d <= today; d = addDays(d, 1)) {
    const { day, performed: isStep } = dayOf(d);
    const index = Math.floor(diffDays(runFrom, d) / cfg.windowDays);
    if (day === 'none') continue;
    if (isStep) {
      performed++;
      if (cfg.milestones.includes(performed)) {
        reached = performed;
        reachedOn = d;
      }
    }
    if (day === 'open' && d < today) held = true;
    if (day === 'minimum' && index === todayIndex) minimumDays++;
    if (day === 'slip') {
      consecutive++;
      slipsBy.set(index, (slipsBy.get(index) ?? 0) + 1);
      if (relapse === null && consecutive >= cfg.consecutiveSlips) relapse = { on: d, cause: 'consecutive' };
      if (relapse === null && (slipsBy.get(index) ?? 0) > limitOf(index)) relapse = { on: d, cause: 'window' };
    } else consecutive = 0;
  }
  const windowFrom = addDays(runFrom, todayIndex * cfg.windowDays);
  return {
    from: runFrom,
    performed,
    milestone: { reached, reachedOn, next: cfg.milestones.find((n) => n > performed) ?? null, held },
    window: {
      index: todayIndex,
      from: windowFrom,
      to: addDays(windowFrom, cfg.windowDays - 1),
      slips: slipsBy.get(todayIndex) ?? 0,
      limit: limitOf(todayIndex),
      minimumDays,
    },
    consecutive,
    relapse,
    settled: performed >= lastMilestone(cfg),
    manyMinimumDays: minimumDays > cfg.minimumDaysNotice,
  };
}

/** A sin habit steps toward its milestones only on a day with no slip at all; an act of worship on every performed day. */
function isPerformedFor(plan: Plan, date: LocalDate, day: MethodDay): boolean {
  return isPerformed(day) && isPerformedDay(plan, date);
}

/** Performed days of the current run up to `today` (no store needed: an excused day is never performed). */
export function runPerformed(plan: Plan, today: LocalDate): number {
  return plan.method ? performedDays(plan, plan.method.runFrom, today) : 0;
}

/** The milestone to announce now: reached within the last `days` days and not held by an open day. */
export function milestoneNews(status: RunStatus | null, today: LocalDate, days = methodConfig().newsDays): number | null {
  const ms = status?.milestone;
  if (!ms || ms.reached === null || ms.reachedOn === null || ms.held) return null;
  return diffDays(ms.reachedOn, today) < days ? ms.reached : null;
}

/**
 * Enters the slips of a day of a `slips` plan: `log` becomes 1 when they stay within the near target, else 0, both as a
 * correction (the latest entry wins on every device), with the count beside it. Throws on a future day or a bad count.
 * For people's rights any count is one, whatever the target, and saying again that it happened changes nothing (what the
 * member already gave back stays marked).
 */
export function logSlips(plan: Plan, date: LocalDate, slips: number, today: LocalDate, now: IsoTime = nowIso()): Plan {
  if (!isSlipsPlan(plan) || plan.method?.target === undefined) throw new RangeError('Not a slips plan');
  if (date > today) throw new RangeError('A future day cannot be entered');
  if (!Number.isInteger(slips) || slips < 0 || slips > MAX_DAY_SLIPS) throw new RangeError('slips must be a whole number 0–999');
  const isRight = isPeopleRight(plan);
  if (isRight && slips > 0 && peopleRightDay(plan, date) === 'happened') return plan;
  const next = correctLog(plan, date, slips <= (isRight ? 0 : plan.method.target) ? 1 : 0, now);
  return { ...next, slips: { ...plan.slips, [date]: isRight ? Math.min(slips, 1) : slips } };
}

/** Takes back a day's count of slips: the day waits again like one never entered (within the grace days). */
export function clearSlips(plan: Plan, date: LocalDate, now: IsoTime = nowIso()): Plan {
  if (!isSlipsPlan(plan)) throw new RangeError('Not a slips plan');
  const { [date]: _taken, ...slips } = plan.slips ?? {};
  const next = correctLog(plan, date, 0, now);
  if (Object.keys(slips).length > 0) return { ...next, slips };
  const { slips: _none, ...rest } = next;
  return rest;
}

/**
 * The amounts offered after a relapse: whole numbers from a cut of {@link MethodConfig.reduceMax} to one of
 * {@link MethodConfig.reduceMin} of `value`, at least `floor`, at most four spread over the range, highest first. Empty
 * when no cut is possible (an amount of 1).
 */
export function reductionChoices(value: number, floor: number, config: MethodConfig = methodConfig()): number[] {
  const lo = Math.max(floor, Math.ceil(value * (1 - config.reduceMax)));
  const hi = Math.floor(value * (1 - config.reduceMin));
  return hi < lo || hi >= value ? [] : spread(lo, hi);
}

/** At most four whole numbers from `lo` to `hi`, spread evenly, highest first. */
function spread(lo: number, hi: number): number[] {
  const span = hi - lo;
  const picks = span <= 3 ? Array.from({ length: span + 1 }, (_, i) => lo + i) : [0, 1, 2, 3].map((i) => lo + Math.round((span * i) / 3));
  return [...new Set(picks)].sort((a, b) => b - a);
}

// ── «الخطوة الوسطى» ──────────────────────────────────────────────────────────────────────────────────────────────
//
// Owner, 2026-12-22: the target of every sin is 0 from the first day, the sins against people among them, and no middle
// target is suggested. A member who says he cannot leave it at once opens a middle step himself: he chooses its number
// and, if he likes, its length, after which he is asked whether he goes down. The app decides neither.

/** The numbers a middle step may take (1 up to one below what the member does now), or null when there is none. */
export function stepRange(plan: Plan): { min: number; max: number } | null {
  if (!isSlipsPlan(plan) || isPeopleRight(plan)) return null;
  const max = Math.max(plan.method?.current ?? 0, ...Object.values(plan.slips ?? {})) - 1;
  return max >= 1 ? { min: 1, max } : null;
}

export interface StepStatus {
  /** The most slips a day the member chose for now. */
  target: number;
  until: LocalDate | null;
  /** Days left up to `until`, that day included; 0 once it has passed, null without a length. */
  daysLeft: number | null;
  /** The length has passed: ask «هل تنزل خطوة؟». */
  due: boolean;
  /** The lower number to propose first (0 at the end); the member may choose any lower one. */
  next: number;
}

/** The middle step a sin habit is on, or null while its target is 0. */
export function stepStatus(plan: Plan, today: LocalDate, config: MethodConfig = methodConfig()): StepStatus | null {
  const target = isSlipsPlan(plan) && !isPeopleRight(plan) ? (plan.method?.target ?? 0) : 0;
  if (target === 0) return null;
  const until = plan.method?.stepUntil ?? null;
  const daysLeft = until === null ? null : Math.max(0, diffDays(today, until) + 1);
  return { target, until, daysLeft, due: daysLeft === 0, next: Math.floor(target * (1 - config.reduceMin)) };
}

/** The longest a middle step may be given at once. */
export const MAX_STEP_DAYS = 365;

/** The method with its target set, and the step's last day (`days` long from `today`) only on a step with a length. */
function withTarget(m: HabitMethod, target: number, today: LocalDate, days?: number): HabitMethod {
  if (days !== undefined && (!Number.isInteger(days) || days < 1 || days > MAX_STEP_DAYS)) throw new RangeError(`days must be a whole number 1–${MAX_STEP_DAYS}`);
  const { stepUntil: _ended, ...rest } = m;
  return { ...rest, target, ...(target > 0 && days !== undefined ? { stepUntil: addDays(today, days - 1) } : {}) };
}

/**
 * The member opens a middle step, changes its number, goes down from it (0: leaves it altogether) or gives it another
 * length: `days` from today, or none. The count of the run goes on. Throws outside {@link stepRange}.
 */
export function setStep(plan: Plan, target: number, today: LocalDate, days?: number, now: IsoTime = nowIso()): Plan {
  const m = plan.method;
  if (!m || !isSlipsPlan(plan)) throw new RangeError('Not a slips plan');
  if (isPeopleRight(plan)) throw new RangeError("People's rights have no step");
  const max = Math.max(stepRange(plan)?.max ?? 0, m.target ?? 0);
  if (!Number.isInteger(target) || target < 0 || target > max) throw new RangeError('The step must be a whole number below what the member does now');
  return { ...plan, method: withTarget(m, target, today, days), updatedAt: now };
}

/** What a relapse offers: lower amounts for an act of worship, a middle step for a sin (above the present target). */
export function relapseChoices(plan: Plan, config: MethodConfig = methodConfig()): number[] {
  if (isPeopleRight(plan)) return [];
  if (isSlipsPlan(plan)) {
    const target = plan.method?.target ?? 0;
    const current = plan.method?.current ?? target;
    const cut = reductionChoices(current, target + 1, config).filter((n) => n > target);
    // A near target already inside the 50–80% cut: what lies between it and the count he started from is easier still.
    return cut.length > 0 || current - 1 <= target ? cut : spread(target + 1, current - 1);
  }
  return reductionChoices(baseAmount(plan), 1, config);
}

export interface RestartInput {
  cause: 'relapse' | 'change';
  reason?: RelapseReason;
  /** An act of worship: the new everyday amount (lower than the present one). */
  amount?: number;
  /** A sin habit: the middle step it starts with (0: none), and its length in days when the member gave one. */
  target?: number;
  stepDays?: number;
}

/**
 * Archives the current run (kept, with its performed days) and starts a new one on `today`, with the new amount or
 * near target when given. A run that started today is replaced, not archived. Throws when the result is invalid.
 */
export function restartRun(plan: Plan, today: LocalDate, input: RestartInput, now: IsoTime = nowIso()): Plan {
  const m = plan.method;
  if (!m) throw new RangeError('Not a method plan');
  const run = newRun(m, today, runPerformed(plan, addDays(today, -1)), input.cause, input.reason);
  const method = input.target === undefined ? run : withTarget(run, input.target, today, input.stepDays);
  const next: Plan = { ...plan, method, amountChangedOn: today, updatedAt: now };
  if (input.amount !== undefined && !isSlipsPlan(plan)) {
    if (plan.season) next.season = { ...plan.season, previous: input.amount };
    else next.amount = input.amount;
    if (next.minimum !== undefined && next.minimum > input.amount) next.minimum = input.amount;
  }
  const err = validatePlan(next);
  if (err) throw new RangeError(`Invalid plan: ${err}`);
  return next;
}

/** The method with its current run archived (unless it started today) and a new one starting on `today`. */
function newRun(m: HabitMethod, today: LocalDate, performed: number, cause: MethodRun['cause'], reason?: RelapseReason): HabitMethod {
  const runs = [...(m.runs ?? [])];
  if (m.runFrom < today) {
    const run: MethodRun = { from: m.runFrom, to: addDays(today, -1), performed, cause };
    if (reason !== undefined) run.reason = reason;
    if (m.from > m.runFrom) run.judgedFrom = m.from;
    runs.push(run);
  }
  const method: HabitMethod = { ...m, from: today, runFrom: today, runs: runs.slice(-MAX_METHOD_RUNS) };
  if (method.runs?.length === 0) delete method.runs;
  return method;
}

/** A copy of the plan whose current run is the archived `run` (to read its days with {@link methodDay}). */
export function planAsRun(plan: Plan, run: MethodRun): Plan {
  const m = plan.method as HabitMethod;
  return { ...plan, method: { ...m, runFrom: run.from, from: run.judgedFrom ?? run.from } };
}

/** The archived runs, newest first. */
export function pastRuns(plan: Plan): MethodRun[] {
  return [...(plan.method?.runs ?? [])].reverse();
}


// ── «تخفّف» programs ─────────────────────────────────────────────────────────────────────────────────────────────
//
// A program is a daily sin habit kept in the vault (owner 2026-12-21): «زللتُ ثم تبتُ» and «زللتُ ولم أتب بعد» are
// slip days, every other state is a kept day, and a day left empty past the grace days is a slip. The target is 0 from
// the first day (a day is one state, not a count), so a relapse offers a new count and no lighter target. Before the
// update day a fall is not judged (no relapse back in time) while the kept days still count toward the milestones.

/** The reasons a program's relapse offers: a program has no amount, so not «كان القدر ثقيلًا». */
export const PROGRAM_RELAPSE_REASONS: readonly RelapseReason[] = RELAPSE_REASONS.filter((r) => r !== 'heavy');

/** «زللتُ ثم تبتُ» or «زللتُ ولم أتب بعد» (both stored as `fell_repented`). */
export function isSlipCheckIn(c: Pick<CheckIn, 'value'>): boolean {
  return c.value === 'fell_repented';
}

/** A running program takes the method once: judged from `today`, its count running from the day it started. */
export function adoptProgramMethod(program: SinProgram, today: LocalDate): SinProgram {
  if (program.method || program.endedAt !== undefined || isPeopleRight(program)) return program;
  return { ...program, method: { from: maxDate(today, program.startedOn), runFrom: program.startedOn } };
}

/** How one day of a program stands: `kept`, `slip`, `open` (still in the grace days) or `none` (not judged). */
export function programDay(program: SinProgram, date: LocalDate, today: LocalDate, config: MethodConfig = methodConfig()): MethodDay {
  const m = program.method;
  if (!m || program.endedAt !== undefined || !isValidDate(date) || date > today || date < m.runFrom) return 'none';
  const c = program.checkIns.find((x) => x.date === date);
  if (c) return !isSlipCheckIn(c) ? 'kept' : date >= m.from ? 'slip' : 'none';
  if (date < m.from) return 'none';
  return diffDays(date, today) <= config.graceDays ? 'open' : 'slip';
}

/** The current count of a running program up to `today`, or null without a method and for people's rights. */
export function programRunStatus(program: SinProgram, today: LocalDate, config: MethodConfig = methodConfig()): RunStatus | null {
  const m = program.method;
  if (!m || program.endedAt !== undefined || isPeopleRight(program)) return null;
  return judgeRun(m.runFrom, today, config, (d) => {
    const day = programDay(program, d, today, config);
    return { day, performed: day === 'kept' };
  });
}

/** Kept days of the program's current count up to `today`. */
export function programRunPerformed(program: SinProgram, today: LocalDate): number {
  const from = program.method?.runFrom;
  if (from === undefined) return 0;
  return program.checkIns.filter((c) => c.date >= from && c.date <= today && !isSlipCheckIn(c)).length;
}

/** After a relapse: the count is archived (never deleted) with the reason, and a new one starts on `today`. */
export function restartProgramRun(program: SinProgram, today: LocalDate, reason?: RelapseReason): SinProgram {
  const m = program.method;
  if (!m || program.endedAt !== undefined) throw new RangeError('Not a running program with a method');
  return { ...program, method: newRun(m, today, programRunPerformed(program, addDays(today, -1)), 'relapse', reason) };
}
