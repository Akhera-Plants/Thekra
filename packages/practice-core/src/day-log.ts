/**
 * Days of a habit as «سجلّي» and the week strip show them (owner round 6, C-01j / C-01r / C-02a / C-02d;
 * docs/plan/2026-11-09-owner-round-6.md §2, §4):
 *
 * - **No empty entries.** A past day a habit asked for is either done or not. Without a log it counts as «لم تتم» once
 *   the day is over; while it can be entered (`isDayEditable`, one window for every rule) the row still asks «هل فعلتها؟» with one «فعلتها»
 *   box ({@link didItBox}). Unticking it is an explicit «لم أفعل»: a corrected 0 (`correctLog`), which syncs like any
 *   correction. Ticking it late logs the day (`logForDay`).
 * - **The week starts on the member's review day** (`HeartPrefs.reviewDay`, Friday by default: the weekly review and the
 *   next week's plan). Past days without logs are «لم تتم» in a calm style (the client's), future days are view-only.
 * - {@link dayDetails}: what a day of «سجلّي» opens (each habit's state, amount and reflection, the day's state, the
 *   «الفرائض» marks and the «قضاء» count). The «تخفّف» part ({@link programDayDetails}) needs the unlocked programs.
 *
 * Pure; the store is never changed (the answer helpers return a new plan).
 */
import { addDays, DEFAULT_REVIEW_DAY, diffDays, isValidDate, nowIso, weekday, type IsoTime, type LocalDate } from './dates.js';
import { planAsksOn, type PlanDayOptions } from './agenda.js';
import { correctLog, isPausedOn, isPeopleRight, madeUpOn, peopleRightDay, type MadeUp, type Plan } from './plan.js';
import { isDayEditable, logForDay } from './streak.js';
import { methodConfig } from './method-config.js';
import { isExcused, type Store } from './storage.js';
import { dayStateOn, requiredOnDay, type DayStateView } from './day-state.js';
import { reflectionOf, type Reflection } from './reflection.js';
import { fardOn, type FardPrayer, type FardStatus } from './fard.js';
import { QADA_KEYS } from './qada.js';
import { withCustomPeriodic } from './periodic.js';
import { activePrograms, type CheckIn, type SinProgram } from './sin-program.js';

/**
 * How one habit stands on one day:
 * - `done`: the day's amount (or more) logged; `partial`: something logged, less than asked (it counts as kept);
 * - `open`: today, nothing yet; `ask`: a past day without a log inside the ask window («هل فعلتها؟», counts as «لم تتم»);
 * - `notDone`: a past day without a log, after the window («لم تتم»); `markedNotDone`: the member said «لم أفعل»;
 * - `excused`: «حال يومي» sick/travel (or the old «عذر»); `notAsked`: the plan's rule skips the day;
 * - `archived`: inside its archive time; `beforeStart`: before the plan existed; `future`: after today (view only).
 */
export type DayLogState =
  | 'done'
  | 'partial'
  | 'open'
  | 'ask'
  | 'notDone'
  | 'markedNotDone'
  | 'excused'
  | 'notAsked'
  | 'archived'
  | 'beforeStart'
  | 'future';

/** The state as a list shows it: an unanswered day of people's rights is not a habit missed, so it reads as «لم تُسجَّل بعد». */
export function shownDayState(plan: Plan, state: DayLogState): DayLogState {
  return isPeopleRight(plan) && (state === 'ask' || state === 'notDone') ? 'open' : state;
}

/** True for the states that count as «لم تتم». */
export function countsAsNotDone(state: DayLogState): boolean {
  return state === 'ask' || state === 'notDone' || state === 'markedNotDone';
}

export function dayLogState(store: Pick<Store, 'settings' | 'plans'>, plan: Plan, date: LocalDate, today: LocalDate, opts: PlanDayOptions = {}): DayLogState {
  if (!isValidDate(date) || !isValidDate(today)) throw new RangeError('Invalid date');
  if (date > today) return 'future';
  if (date < plan.createdOn) return 'beforeStart';
  if (isPausedOn(plan, date)) return 'archived';
  const done = plan.log[date] ?? 0;
  // People's rights: it happened or it did not, whatever target an older entry was held against.
  if (isPeopleRight(plan) && peopleRightDay(plan, date) === 'happened') return 'markedNotDone';
  if (done > 0) return done >= requiredOnDay(store, plan, date) ? 'done' : 'partial';
  if (!planAsksOn(plan, date, opts)) return 'notAsked';
  // «منهجية الزلّات»: a sin has no excuse, and its day is answered by its count (a count taken back asks again).
  const slipsPlan = plan.unit === 'slips';
  if (!slipsPlan && isExcused(store, date)) return 'excused';
  if (date === today) return 'open';
  if (slipsPlan ? plan.slips?.[date] !== undefined : plan.logCorrectedAt?.[date] !== undefined) return 'markedNotDone';
  return isDayEditable(date, today) ? 'ask' : 'notDone';
}

/** «فعلتها» for a past (or today's) day: logs the day's amount, or `amount`. It was done on its own day: an act done later is `markMadeUp`. */
export function answerDidIt(store: Pick<Store, 'settings' | 'plans'>, plan: Plan, date: LocalDate, today: LocalDate, amount?: number, now: IsoTime = nowIso()): Plan {
  if (date > today) throw new RangeError('A future day cannot be logged');
  const missing = Math.max(0, requiredOnDay(store, plan, date) - (plan.log[date] ?? 0));
  const add = amount ?? missing;
  return add > 0 ? logForDay(plan, date, add, today, now) : plan;
}

/** «لم أفعل»: an explicit «not done» (a corrected 0, synced). Throws for a future day. */
export function answerDidNot(plan: Plan, date: LocalDate, today: LocalDate, now: IsoTime = nowIso()): Plan {
  if (date > today) throw new RangeError('A future day cannot be marked');
  return correctLog(plan, date, 0, now);
}

/**
 * The «فعلتها» box of a past day (owner 2026-12-21: one box that toggles, in place of «فعلتها / لم أفعل»). It shows while
 * the day can still be answered, a past day inside the grace days that asked for the habit: ticked when the
 * day's amount is logged, half when some of it is, empty otherwise; `null` when the day shows no box. Ticking calls
 * {@link answerDidIt}, unticking {@link answerDidNot}.
 */
export function didItBox(state: DayLogState, date: LocalDate, today: LocalDate): boolean | 'mixed' | null {
  if (date >= today || !isDayEditable(date, today)) return null;
  if (state === 'done') return true;
  if (state === 'partial') return 'mixed';
  return state === 'ask' || state === 'markedNotDone' ? false : null;
}

/**
 * Every row that asks «هل فعلتها؟» now, newest day first: (plan, date). Periodic acts are left out. `keep` holds rows
 * answered while the list is open: they stay in their place, so their «فعلتها» box can be unticked again.
 */
export function pendingAsks(
  store: Store,
  today: LocalDate,
  opts: PlanDayOptions & { isPeriodicAct?: (plan: Plan) => boolean; keep?: readonly { planId: string; date: LocalDate }[] } = {},
): { planId: string; date: LocalDate }[] {
  const periodic = withCustomPeriodic(opts.isPeriodicAct);
  const kept = (planId: string, date: LocalDate) => opts.keep?.some((k) => k.planId === planId && k.date === date) ?? false;
  const out: { planId: string; date: LocalDate }[] = [];
  for (let i = 1; i <= methodConfig().graceDays; i++) {
    const date = addDays(today, -i);
    for (const plan of store.plans) {
      if (periodic(plan)) continue;
      if (kept(plan.id, date) || dayLogState(store, plan, date, today, opts) === 'ask') out.push({ planId: plan.id, date });
    }
  }
  return out;
}

/** A past day with something not logged yet that can still be logged. */
export interface UnloggedDay {
  date: LocalDate;
  /** The habits not logged that day. */
  planIds: string[];
  /** The last day it can be logged, and how many days are left until then (0: today is the last). */
  lastDay: LocalDate;
  daysLeft: number;
}

/** «أيام لم تُسجّل»: the oldest first, so the first is the one whose time ends soonest. Same rows as {@link pendingAsks}. */
export function unloggedDays(store: Store, today: LocalDate, opts: Parameters<typeof pendingAsks>[2] = {}): UnloggedDay[] {
  const { graceDays } = methodConfig();
  const byDate = new Map<LocalDate, string[]>();
  for (const { planId, date } of pendingAsks(store, today, opts)) byDate.set(date, [...(byDate.get(date) ?? []), planId]);
  return [...byDate]
    .map(([date, planIds]) => ({ date, planIds, lastDay: addDays(date, graceDays), daysLeft: graceDays - diffDays(date, today) }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

// ── The week strip ─────────────────────────────────────────────────────────────────────────────────────────────

/** The first day of the week holding `date`: the latest `reviewDay` (0 = Sunday … 6 = Saturday) on or before it. */
export function weekStart(date: LocalDate, reviewDay: number = DEFAULT_REVIEW_DAY): LocalDate {
  if (!Number.isInteger(reviewDay) || reviewDay < 0 || reviewDay > 6) throw new RangeError('Invalid reviewDay');
  return addDays(date, -((weekday(date) - reviewDay + 7) % 7));
}

/** The seven days of the week holding `date`, starting on the review day. */
export function weekDays(date: LocalDate, reviewDay: number = DEFAULT_REVIEW_DAY): LocalDate[] {
  const start = weekStart(date, reviewDay);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** One day of the strip: `done` (every asked habit kept), `partial`, `notDone` («لم تتم», calm), `open` (today), `excused`, `empty` (nothing asked), `future`. */
export type WeekDayStatus = 'done' | 'partial' | 'notDone' | 'open' | 'excused' | 'empty' | 'future';

export interface WeekStripDay {
  date: LocalDate;
  isToday: boolean;
  status: WeekDayStatus;
  /** Habits asked that day, and kept (done or partial). */
  asked: number;
  kept: number;
  dayState: DayStateView;
}

/**
 * The week strip at the top of «عاداتي» (the week of `date`, from the review day): each day's status over the habits
 * (periodic acts and people's rights left out: the counts hold only what is measured). Days after `today` are `future`.
 */
export function weekStrip(
  store: Store,
  date: LocalDate,
  today: LocalDate,
  opts: PlanDayOptions & { reviewDay?: number; isPeriodicAct?: (plan: Plan) => boolean } = {},
): WeekStripDay[] {
  const periodic = withCustomPeriodic(opts.isPeriodicAct);
  const habits = store.plans.filter((p) => !periodic(p) && !isPeopleRight(p));
  return weekDays(date, opts.reviewDay).map((d) => {
    const dayState = dayStateOn(store, d);
    const base = { date: d, isToday: d === today, dayState };
    if (d > today) return { ...base, status: 'future' as const, asked: 0, kept: 0 };
    const states = habits.map((p) => dayLogState(store, p, d, today, opts)).filter((s) => s !== 'notAsked' && s !== 'archived' && s !== 'beforeStart' && s !== 'future');
    const kept = states.filter((s) => s === 'done' || s === 'partial').length;
    const asked = states.length;
    let status: WeekDayStatus;
    if (dayState.excused) status = 'excused';
    else if (asked === 0) status = 'empty';
    else if (kept === asked) status = 'done';
    else if (d === today) status = 'open';
    else status = kept > 0 ? 'partial' : 'notDone';
    return { ...base, status, asked, kept };
  });
}

// ── A day of «سجلّي» ─────────────────────────────────────────────────────────────────────────────────────────

export interface HabitDayDetail {
  planId: string;
  title: string;
  state: DayLogState;
  done: number;
  required: number;
  /** Done on a later day (no `by`), or another good deed after the slip («عودة», `by`: its habit key). */
  madeUp: MadeUp | null;
  reflection: Reflection | null;
}

export interface DayDetails {
  date: LocalDate;
  dayState: DayStateView;
  /** Habits and periodic plans that existed that day (not before their start, not after today). */
  habits: HabitDayDetail[];
  /** «الفرائض» marks of the day (all null when none or when off). */
  fard: Record<FardPrayer, FardStatus | null>;
  /** «قضاء الفوائت» made up that day (all keys). */
  qada: number;
}

/** What «سجلّي» shows when a day is opened (week or month). */
export function dayDetails(store: Store, date: LocalDate, today: LocalDate, opts: PlanDayOptions = {}): DayDetails {
  const habits: HabitDayDetail[] = [];
  for (const plan of store.plans) {
    const state = dayLogState(store, plan, date, today, opts);
    if (state === 'beforeStart' || state === 'future') continue;
    habits.push({
      planId: plan.id,
      title: plan.title,
      state,
      done: plan.log[date] ?? 0,
      required: requiredOnDay(store, plan, date),
      madeUp: madeUpOn(plan, date),
      reflection: reflectionOf(store, plan.id, date),
    });
  }
  let qada = 0;
  for (const l of store.qadaLogs ?? []) if (l.date === date && QADA_KEYS.includes(l.prayer)) qada += l.count;
  return { date, dayState: dayStateOn(store, date), habits, fard: fardOn(store, date), qada };
}

/** One running program's day (only with the programs unlocked: everything here is vault data). */
export interface ProgramDayDetail {
  sinSlug: string;
  checkIn: CheckIn | null;
}

/** The «تخفّف» part of a day of «سجلّي»: each running program's check-in (note, «ما الذي أعانك / صعّب», chips). */
export function programDayDetails(programs: readonly SinProgram[], date: LocalDate): ProgramDayDetail[] {
  return activePrograms(programs)
    .filter((p) => p.startedOn <= date)
    .map((p) => ({ sinSlug: p.sinSlug, checkIn: p.checkIns.find((c) => c.date === date) ?? null }));
}
