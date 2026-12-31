/**
 * «عاداتي» today view, shared by the website, the extension and the app: what one day asks for across every track
 * (good habits, صلة الرحم, the sin program, sunnah occasions), and how present the user was on each day.
 *
 * Method (docs/research/anas-sheikh-akrim/4EkrbmmIlno-analysis.md §8): any amount logged counts as a day and there are
 * no failure words, so this module exposes presence and the plans' own adherence band. The run of complete days
 * («سجلّي», owner decision 2026-10-31) lives in `streak.ts`. The sin program appears only as a generic check-in
 * (roadmap §0.2): no slug ever leaves `programs`.
 */
import { addDays, diffDays, eachDay, type LocalDate } from './dates.js';
import { isRelativeOpen, latestDate, nextDue, type Relative } from './kinship.js';
import {
  adherence,
  adherenceBand,
  isPaused,
  isPausedOn,
  isPeopleRight,
  isDayAnswered,
  isFastingPlan,
  isPlanDueOn,
  FASTING_DEED,
  minimumOf,
  status,
  type AdherenceBand,
  type Plan,
  type PlanStatus,
  type PlanStatusOptions,
} from './plan.js';
import { isExcused } from './storage.js';
import { isBarredOnDay, requiredOnDay } from './day-state.js';
import { isForbiddenFastingDay, occurrences, type Rule } from './rules.js';
import { activePrograms, runningPrograms, type SinProgram } from './sin-program.js';
import type { Store } from './storage.js';

/** A sunnah occasion from the practice catalog (`occasions` of `GET /v1/practice/catalog`). */
export interface AgendaOccasion {
  key: string;
  titleAr: string;
  titleEn: string;
  deed: string;
  rule: Rule;
}

export interface HabitItem {
  kind: 'habit';
  planId: string;
  required: number;
  done: number;
  remaining: number;
  complete: boolean;
  /**
   * «لا تفوّتها مرتين»: the day before asked for this plan and nothing was logged (and it was not excused). The row
   * goes first, with {@link minimum} and the line «أمس فات، واليوم ولو بالقليل».
   */
  missedYesterday?: true;
  /** With {@link missedYesterday}: the smallest amount that keeps the day (`minimumOf`). */
  minimum?: number;
}

export interface RelativeItem {
  kind: 'relative';
  relativeId: string;
  /** The contact was logged on this day. */
  done: boolean;
  /** Days past its due date on this day (0 = due this day). */
  overdueDays: number;
}

/** The sin program, generic on purpose: the item says only whether this day has a check-in. */
export interface ProgramItem {
  kind: 'program';
  done: boolean;
}

export interface OccasionItem {
  kind: 'occasion';
  key: string;
  titleAr: string;
  titleEn: string;
  deed: string;
}

export type AgendaItem = HabitItem | RelativeItem | ProgramItem | OccasionItem;

export interface AgendaOptions {
  occasions?: readonly AgendaOccasion[];
  hijriOffset?: number;
  /**
   * The schedule a plan without its own `rule` follows: the catalog habit's `defaultRule` (e.g. Monday and Thursday
   * for the sunnah fast). Without it such a plan is asked for every day. Pass the same lookup the reminders use.
   */
  defaultRuleOf?: (plan: Plan) => Rule | undefined;
}

/** The options that decide which days a plan asks for (no occasions). */
export type PlanDayOptions = Pick<AgendaOptions, 'hijriOffset' | 'defaultRuleOf'>;

/**
 * A plan asks for something on `date` on its own days only ({@link isPlanDueOn}: its `rule`, else the catalog rule,
 * else every day); it never asks before it starts. A day it does not ask for can still be logged.
 */
export function planAsksOn(plan: Plan, date: LocalDate, opts: PlanDayOptions = {}): boolean {
  if (date < plan.createdOn || isPausedOn(plan, date)) return false;
  return isPlanDueOn(plan, date, opts.defaultRuleOf?.(plan), { hijriOffset: opts.hijriOffset ?? 0 });
}

/**
 * Everything beyond the plan itself that decides its asked days for `status`, `adherence` and `targetDaysIn`: the
 * catalog habit's default rule (a catalog habit keeps no rule of its own), the Hijri offset (the store's when `opts`
 * gives none) and the member's excused days. The web and the app pass this, never the plan alone, so a Friday habit or
 * a week of travel is never read as a relapse (round 9, cycle 2).
 */
export function planScheduleIn(store: Pick<Store, 'settings'>, plan: Plan, opts: PlanDayOptions = {}): PlanStatusOptions {
  const out: PlanStatusOptions = {
    hijriOffset: opts.hijriOffset ?? store.settings.hijriOffset ?? 0,
    isExcused: (date) => isExcused(store, date),
  };
  const fallback = opts.defaultRuleOf?.(plan);
  if (fallback) out.fallback = fallback;
  return out;
}

/** practice-core `status` with {@link planScheduleIn}: the old seven-asked-days relapse of a habit with no method. */
export function planStatusIn(store: Pick<Store, 'settings'>, plan: Plan, today: LocalDate, opts: PlanDayOptions = {}): PlanStatus {
  return status(plan, today, planScheduleIn(store, plan, opts));
}

/**
 * True when the day leaves the plan out of view altogether: an act a day of a legal bar does not ask
 * (`isBarredOnDay`), or a fast on a day whose fast is forbidden (`isForbiddenFastingDay`). Such a plan is neither asked
 * nor offered as «ليست مطلوبة اليوم».
 */
export function isHiddenOn(store: Pick<Store, 'settings'>, plan: Plan, date: LocalDate, opts: PlanDayOptions = {}): boolean {
  return isBarredOnDay(store, plan, date) || (isFastingPlan(plan) && isForbiddenFastingDay(date, opts.hijriOffset ?? 0));
}

/**
 * Plans that exist on `date` but do not ask for it («ليست مطلوبة اليوم»): still loggable, never counted as missed.
 * A plan paused on that day is not among them (it lives under «موقوفة مؤقتًا» in «عاداتي»), nor one the day hides
 * ({@link isHiddenOn}).
 */
export function plansNotAskedOn(store: Store, date: LocalDate, opts: PlanDayOptions = {}): Plan[] {
  return store.plans.filter((p) => p.createdOn <= date && !isPausedOn(p, date) && !planAsksOn(p, date, opts) && !isHiddenOn(store, p, date, opts));
}

/**
 * «لا تفوّتها مرتين»: true when the day before `date` asked for the plan, nothing was logged that day and the day was
 * not marked «عذر».
 */
export function missedDayBefore(store: Store, plan: Plan, date: LocalDate, opts: PlanDayOptions = {}): boolean {
  const before = addDays(date, -1);
  if (!planAsksOn(plan, before, opts) || isExcused(store, before)) return false;
  if (plan.unit === 'slips') return plan.slips?.[before] === undefined;
  return (plan.log[before] ?? 0) <= 0;
}

function habitItem(store: Pick<Store, 'settings' | 'plans'>, plan: Plan, date: LocalDate): HabitItem {
  // Round 6 «حال يومي»: a hard day asks the plan's «القدر الأدنى».
  const required = requiredOnDay(store, plan, date);
  const done = plan.log[date] ?? 0;
  // A sin habit («منهجية الزلّات») is complete once the day's slips are entered, whatever their number.
  const complete = isDayAnswered(plan, date, required);
  const remaining = complete ? 0 : Math.max(1, required - done);
  return { kind: 'habit', planId: plan.id, required, done, remaining, complete };
}

/**
 * A relative belongs to a day when it was contacted that day, or when its next due date (as seen on that day) has
 * arrived: due today, or overdue and still waiting.
 */
function relativeItem(rel: Relative, date: LocalDate): RelativeItem | null {
  if (rel.history.includes(date)) return { kind: 'relative', relativeId: rel.id, done: true, overdueDays: 0 };
  // A person is not due before he was in the list: before his rhythm's first day, or before his first contact.
  if ((rel.rule.kind === 'everyNDays' || rel.rule.kind === 'everyNWeeks') && date < rel.rule.anchor) return null;
  if (rel.history.length > 0 && rel.history.every((d) => d > date)) return null;
  const before = rel.history.filter((d) => d < date);
  const asOfDay: Relative = { ...rel, history: before, lastContactedOn: latestDate(before) };
  const due = nextDue(asOfDay, date);
  if (due > date) return null;
  const overdueDays = diffDays(due, date);
  return { kind: 'relative', relativeId: rel.id, done: false, overdueDays };
}

function programItem(programs: readonly SinProgram[], date: LocalDate): ProgramItem | null {
  const active = runningPrograms(programs).filter((p) => p.startedOn <= date);
  if (active.length === 0) return null;
  return { kind: 'program', done: active.some((p) => p.checkIns.some((c) => c.date === date)) };
}

function occasionItems(occasions: readonly AgendaOccasion[], date: LocalDate, hijriOffset: number): OccasionItem[] {
  const out: OccasionItem[] = [];
  for (const o of occasions) {
    // No fast is offered on a day whose fast is forbidden (الأيام البيض on 13 Dhu al-Hijja).
    if (o.deed === FASTING_DEED && isForbiddenFastingDay(date, hijriOffset)) continue;
    try {
      if (occurrences(o.rule, date, date, { hijriOffset }).length === 0) continue;
    } catch {
      // A Hijri rule on a runtime without Umm al-Qura: a wrong date is worse than none.
      continue;
    }
    out.push({ kind: 'occasion', key: o.key, titleAr: o.titleAr, titleEn: o.titleEn, deed: o.deed });
  }
  return out;
}

/**
 * Everything one day asks for, in reading order: sunnah occasions first (they shape the day), then habits, then
 * relatives (overdue first), then the private check-in last. A habit missed the day before («لا تفوّتها مرتين») is the
 * first habit; paused plans and visited sick people are not in the day. Pure; the store is not changed.
 */
export function dayAgenda(store: Store, date: LocalDate, opts: AgendaOptions = {}): AgendaItem[] {
  const asked = store.plans.filter((p) => planAsksOn(p, date, opts) && !isBarredOnDay(store, p, date)).map((p) => {
    const item = habitItem(store, p, date);
    if (missedDayBefore(store, p, date, opts)) {
      item.missedYesterday = true;
      item.minimum = Math.min(minimumOf(p), item.required);
    }
    return item;
  });
  // «لا تفوّتها مرتين»: a habit missed the day before goes first (each group keeps its order).
  const habits = [...asked.filter((h) => h.missedYesterday), ...asked.filter((h) => !h.missedYesterday)];
  const relatives = store.relatives
    .filter((r) => isRelativeOpen(r) || r.history.includes(date))
    .map((r) => relativeItem(r, date))
    .filter((r): r is RelativeItem => r !== null)
    .sort((a, b) => Number(a.done) - Number(b.done) || b.overdueDays - a.overdueDays);
  const program = programItem(store.programs, date);
  return [
    ...occasionItems(opts.occasions ?? [], date, opts.hijriOffset ?? 0),
    ...habits,
    ...relatives,
    ...(program ? [program] : []),
  ];
}

/** Items of a day that can be done (occasions are information, not tasks). */
export function actionable(items: readonly AgendaItem[]): Exclude<AgendaItem, OccasionItem>[] {
  return items.filter((i): i is Exclude<AgendaItem, OccasionItem> => i.kind !== 'occasion');
}

/** Whether an actionable item is done on its day. */
export function isItemDone(item: Exclude<AgendaItem, OccasionItem>): boolean {
  return item.kind === 'habit' ? item.complete : item.done;
}

export interface DayPresence {
  date: LocalDate;
  /** Something was asked that day (a habit, a due relative or a check-in). */
  asked: boolean;
  /** Anything at all was done that day: any habit amount, a contact or a check-in («أي قدر يُحسب»). */
  present: boolean;
  /** Share of the day's actionable items fully done, 0…1 (1 when nothing was asked). */
  share: number;
}

/** Presence per day from `from` to `to` (inclusive): the marks of the month grid in «سجلّي»; people's rights are left out of it. */
export function presence(store: Store, from: LocalDate, to: LocalDate, opts: PlanDayOptions = {}): DayPresence[] {
  const measured = { ...store, plans: store.plans.filter((p) => !isPeopleRight(p)) };
  return eachDay(from, to).map((date) => {
    const items = actionable(dayAgenda(measured, date, opts));
    const doneCount = items.filter(isItemDone).length;
    const present =
      measured.plans.some((p) => (p.log[date] ?? 0) > 0) ||
      store.relatives.some((r) => r.history.includes(date)) ||
      activePrograms(store.programs).some((p) => p.checkIns.some((c) => c.date === date));
    return { date, asked: items.length > 0, present, share: items.length === 0 ? 1 : doneCount / items.length };
  });
}

export interface MonthSummary {
  /** Days with anything done in the window. */
  presentDays: number;
  /** Mean adherence of the plans over the window (0…1), people's rights left out, or null without plans. */
  adherence: number | null;
  /** The band of that adherence, shown as a description without a verdict («أتممت أكثر أيامك»…), or null without plans. */
  band: AdherenceBand | null;
}

/** «وين وصلت»: the last `days` days up to `today`. Plans younger than the window count from their start. */
export function monthSummary(store: Store, today: LocalDate, days = 30, opts: PlanDayOptions = {}): MonthSummary {
  const from = addDays(today, -(days - 1));
  const presentDays = presence(store, from, today, opts).filter((d) => d.present).length;
  const plans = store.plans.filter((p) => p.createdOn <= today && !isPaused(p) && !isPeopleRight(p));
  if (plans.length === 0) return { presentDays, adherence: null, band: null };
  const mean = plans.reduce((sum, p) => sum + adherence(p, from, today, [], planScheduleIn(store, p, opts)), 0) / plans.length;
  const youngest = Math.min(...plans.map((p) => diffDays(p.createdOn, today)));
  return { presentDays, adherence: mean, band: adherenceBand(mean, youngest) };
}
