/**
 * View-model builders for «أعِنّي على طاعة». All numbers and rules come from @thekra/practice-core
 * (start amounts, ladder, hold, adherence bands, ebb, season, relapse, load); this file only shapes them
 * for the page and builds the reminder calendar file.
 */
import {
  methodConfig,
  orderedSlots,
  planSlotTimes,
  slotChoices,
  type PrayerAnchor,
  type PrayerTimes,
  addDays,
  adherence,
  adherenceBand,
  buildIcs,
  canIncrease,
  createPlan,
  decreaseTo,
  isDailyPlan,
  newMethod,
  restartRun,
  diffDays,
  eachDay,
  isHijriSupported,
  isEbbOn,
  isPeopleRight,
  isPlanDueOn,
  LADDER,
  nextStep,
  nowIso,
  occurrences,
  occurrencesToEvents,
  relapseSuggestion,
  reminderSlots,
  requiredOn,
  status,
  timeToMinutes,
  toHijri,
  baseAmount,
  validatePlan,
  endEbb,
  startEbb,
  updatePlan,
  type AdherenceBand,
  type DeedWindow,
  type IcsEvent,
  type IsoTime,
  type LocalDate,
  type Plan,
  type PlanDayOptions,
  type Rule,
  type Store,
} from '@thekra/practice-core';
import type { PracticeHabit } from '@/lib/types/practice';
import { newUuid } from './ids';

/**
 * The days a plan asks for on the hub and the habits page (practice-core `planAsksOn` / `isPlanDueOn`): its own rule,
 * else its catalog habit's default rule, else every day. The same answer as {@link planToday} and the reminders.
 */
export function planDayOptions(habits: ReadonlyMap<string, PracticeHabit>, hijriOffset: number): PlanDayOptions {
  return { hijriOffset, defaultRuleOf: (plan) => habitOf(plan, habits)?.defaultRule };
}

/** The catalog habit of a plan (`habitKey`; plans from before accounts used the key as their id). */
export function habitOf(plan: Plan, habits: ReadonlyMap<string, PracticeHabit>): PracticeHabit | undefined {
  return habits.get(plan.habitKey ?? plan.id);
}

/** Active days a week at the beginning (lecture: 3 + 4 at the start). */
export const DEFAULT_ACTIVE_DAYS = 3;
/** The lecture asks for at least two times a day to do a habit. */
export const SUGGESTED_SLOTS = 2;
/** Window of the monthly adherence band and of the «آخر 30 يومًا» count. */
export const MONTH_DAYS = 30;
/** Days shown as dots in «وين وصلت»: the same window as the count beside them. */
export const PROGRESS_DAYS = MONTH_DAYS;
export const REMINDER_DAYS = 30;

export type Distance = 'far' | 'near';

export interface PlanChoice {
  distance: Distance;
  /** «منهجية الزلّات»: the daily amount the member chose (an act of worship); absent: the start of `distance`. */
  amount?: number;
  /** «منهجية الزلّات»: the count now and, for a habit of slips, the near target. */
  current?: number;
  target?: number;
  /** `HH:MM` times and/or prayer anchors («after-fajr»…), from the «متى؟» step. */
  slots: (string | PrayerAnchor)[];
  activeDaysPerWeek: number;
  /** The minutes one unit takes (practice-core `chosenUnitMinutes`), when the habit takes time of its own. */
  unitMinutes?: number;
}

/** A plan for a catalog habit: a client UUID (the server's id), with the habit key kept as `habitKey`. */
export function planFromHabit(habit: PracticeHabit, choice: PlanChoice, today: LocalDate, id: string = newUuid()): Plan {
  if (habit.slips) {
    return createPlan({
      id,
      habitKey: habit.key,
      deedSlug: habit.deed,
      title: habit.titleAr,
      unit: 'slips',
      amount: 1,
      activeDaysPerWeek: 7,
      ...sortedSlots(choice.slots),
      createdOn: today,
      // People's rights: the target is none, and no count is asked or kept (practice-core `isPeopleRight`).
      method: newMethod(today, habit.slips.category === 'haqq_ibad' ? { target: 0 } : { current: choice.current ?? 0, target: choice.target ?? 0 }),
    });
  }
  const amount = choice.amount ?? habit.start[choice.distance];
  return createPlan({
    id,
    habitKey: habit.key,
    deedSlug: habit.deed,
    title: habit.titleAr,
    unit: habit.unit,
    amount: habit.ceiling !== undefined ? Math.min(amount, habit.ceiling) : amount,
    ceiling: habit.ceiling,
    activeDaysPerWeek: choice.activeDaysPerWeek,
    ...sortedSlots(choice.slots, habit.window),
    ...(choice.unitMinutes !== undefined ? { unitMinutes: choice.unitMinutes } : {}),
    createdOn: today,
  });
}

/**
 * «منهجية الزلّات»: a habit the method applies to once added: not a periodic act, and asked every day by default (a
 * habit of slips always). The wizard asks it «عددك الآن» and «هدفك» instead of far / near.
 */
export function isMethodHabit(habit: PracticeHabit | undefined): boolean {
  if (!habit || habit.kind === 'periodic') return false;
  return habit.slips !== undefined || habit.defaultRule.kind === 'daily';
}

/** The new plan with its method when it is daily (an act of worship; a habit of slips has it from `planFromHabit`). */
export function withMethod(plan: Plan, habit: PracticeHabit, today: LocalDate, current: number | undefined): Plan {
  if (plan.method || habit.kind === 'periodic' || !isDailyPlan(plan, habit.defaultRule)) return plan;
  return { ...plan, method: newMethod(today, current !== undefined ? { current } : {}) };
}

/**
 * Unique choices in the order they ring by default (practice-core `orderedSlots`); with the habit's window, a night
 * time of a window past midnight comes after the evening ones.
 */
export function sortedSlots(choices: readonly (string | PrayerAnchor)[], window?: DeedWindow): Pick<Plan, 'slots' | 'slotAnchors'> {
  return orderedSlots(choices, window);
}

/**
 * What {@link planToday} needs to know about the plan's schedule: practice-core `isPlanDueOn` with the catalog
 * habit's default rule as fallback, the same answer the reminders file and the push planner use.
 */
export interface PlanSchedule {
  /** The catalog habit's default rule, used when the plan has no rule of its own. */
  fallback?: Rule;
  hijriOffset?: number;
  /** Today's prayer times for anchored slots («بعد الفجر»…); default times when absent. */
  prayer?: PrayerTimes;
  /** The member's excused days (practice-core `isExcused`): not asked days of the relapse rule. */
  isExcused?: (date: LocalDate) => boolean;
}

export interface PlanToday {
  /** The habit is asked for today (its rule fires). On other days anything logged still counts. */
  isDueToday: boolean;
  required: number;
  done: number;
  remaining: number;
  isComplete: boolean;
  /** Something done, not all of it: the «أكمل يومك» moment (same-day make-up). */
  isPartial: boolean;
  /** Asked for today, a reminder time has passed and the amount is not done yet. */
  isDue: boolean;
  /** The next reminder time today; null when none is left or the habit is not asked for today. */
  nextSlot: string | null;
  canIncrease: boolean;
  /** The single ladder step an increase would reach (capped at the ceiling). */
  increaseTo: number | null;
  /** First day an increase can be considered (hold period). */
  holdUntil: LocalDate;
  isRelapse: boolean;
  relapseTo: number | null;
  /** Null for people's rights: they are not measured. */
  band: AdherenceBand | null;
  ageDays: number;
  /** Days with anything logged in the last {@link MONTH_DAYS}. */
  doneDaysInMonth: number;
}

export function planToday(plan: Plan, today: LocalDate, nowMinutes: number, schedule: PlanSchedule = {}): PlanToday {
  const isDueToday = isPlanDueOn(plan, today, schedule.fallback, { hijriOffset: schedule.hijriOffset ?? 0 });
  const asked = { fallback: schedule.fallback, hijriOffset: schedule.hijriOffset ?? 0, isExcused: schedule.isExcused };
  const required = requiredOn(plan, today);
  const done = plan.log[today] ?? 0;
  const remaining = Math.max(0, required - done);
  const times = [...planSlotTimes(plan, schedule.prayer)].sort();
  const passed = times.filter((slot) => timeToMinutes(slot) <= nowMinutes);
  const upcoming = times.filter((slot) => timeToMinutes(slot) > nowMinutes);
  const ageDays = diffDays(plan.createdOn, today);
  const monthStart = addDays(today, -(MONTH_DAYS - 1));
  const step = nextStep(plan.amount);
  const increaseTo = step === null ? null : plan.ceiling !== undefined ? Math.min(step, plan.ceiling) : step;
  // A method habit's relapse is practice-core `runStatus` (the relapse sheet); the old 7-day rule is for the others.
  const isRelapse = !plan.method && status(plan, today, asked) === 'relapse';
  const base = baseAmount(plan);
  const suggestion = relapseSuggestion(base);
  return {
    isDueToday,
    required,
    done,
    remaining,
    isComplete: remaining === 0,
    isPartial: done > 0 && remaining > 0,
    isDue: isDueToday && remaining > 0 && passed.length > 0,
    nextSlot: isDueToday ? (upcoming[0] ?? null) : null,
    canIncrease: canIncrease(plan, today),
    increaseTo,
    holdUntil: addDays(plan.amountChangedOn, methodConfig().holdDays),
    isRelapse,
    relapseTo: isRelapse && suggestion < base ? suggestion : null,
    band: isPeopleRight(plan) ? null : adherenceBand(adherence(plan, monthStart, today, [], asked), ageDays),
    ageDays,
    doneDaysInMonth: eachDay(maxOf(monthStart, plan.createdOn), today).filter((d) => (plan.log[d] ?? 0) > 0).length,
  };
}

/**
 * The one action at the end of a habit's row in «عاداتي» (owner, 2026-11-01): «استأنف» while paused, «تمّ ✓» once the
 * day's amount is logged (a second tap takes it back), «سجّل» when the habit is asked for today, and a quiet «سجّل» on
 * other days (anything done still counts).
 */
export type PlanAction = 'resume' | 'done' | 'log' | 'logQuiet';

export function planAction(view: Pick<PlanToday, 'isDueToday' | 'isComplete' | 'done'>, isPaused: boolean): PlanAction {
  if (isPaused) return 'resume';
  if (view.isComplete && view.done > 0) return 'done';
  return view.isDueToday ? 'log' : 'logQuiet';
}

function maxOf(a: LocalDate, b: LocalDate): LocalDate {
  return a > b ? a : b;
}

/** The last {@link PROGRESS_DAYS} days for «وين وصلت»: done or not, never "missed". */
export function progressDays(plan: Plan, today: LocalDate): { date: LocalDate; done: boolean; beforeStart: boolean }[] {
  return eachDay(addDays(today, -(PROGRESS_DAYS - 1)), today).map((date) => ({
    date,
    done: (plan.log[date] ?? 0) > 0,
    beforeStart: date < plan.createdOn,
  }));
}

/** Today's last day of Ramadan when today is in Ramadan (Umm al-Qura + the user's offset), else null. */
export function ramadanEnd(today: LocalDate, hijriOffset: number): LocalDate | null {
  if (!isHijriSupported() || toHijri(today, hijriOffset).month !== 9) return null;
  const days = occurrences({ kind: 'hijriWindow', month: 9, fromDay: 1, toDay: 30 }, today, addDays(today, 31), { hijriOffset });
  let end = today;
  for (const day of days) {
    if (diffDays(end, day) > 1) break;
    end = day;
  }
  return end;
}

/**
 * «وضع رمضان» for a plan: the higher step and the last day of Ramadan, offered only while today is in Ramadan (Umm
 * al-Qura + the user's offset), never before or after it, never twice (a plan already in a season), and only when a
 * higher step exists. The same check runs again when the button is pressed.
 */
export function ramadanSeasonOffer(plan: Plan, today: LocalDate, hijriOffset: number): { amount: number; until: LocalDate } | null {
  if (plan.season) return null;
  const until = ramadanEnd(today, hijriOffset);
  if (!until) return null;
  const step = nextStep(baseAmount(plan));
  if (step === null) return null;
  const amount = plan.ceiling !== undefined ? Math.min(step, plan.ceiling) : step;
  return amount > baseAmount(plan) ? { amount, until } : null;
}

const DAILY: Rule = { kind: 'daily' };

/**
 * Reminder events for the next {@link REMINDER_DAYS} days: every reminder slot (`reminderSlots`) of every plan on the days it is due (the
 * plan's rule, else its habit's default rule, else daily: the same answer as `isPlanDueOn`). Titles are the
 * habit titles (good deeds, not private).
 */
export function planReminderEvents(
  plans: readonly Plan[],
  habits: ReadonlyMap<string, PracticeHabit>,
  today: LocalDate,
  lang: 'ar' | 'en',
  hijriOffset: number,
): IcsEvent[] {
  const to = addDays(today, REMINDER_DAYS - 1);
  const events: IcsEvent[] = [];
  for (const plan of plans) {
    // practice-core `reminderSlots`: nothing while paused, the first slot only for an established habit.
    const slots = reminderSlots(plan);
    if (slots.length === 0) continue;
    const habit = habitOf(plan, habits);
    const rule = plan.rule ?? habit?.defaultRule ?? DAILY;
    if (rule.kind.startsWith('hijri') && !isHijriSupported()) continue;
    const title = lang === 'en' && habit ? habit.titleEn : plan.title;
    for (const slot of slots) {
      events.push(
        ...occurrencesToEvents(
          rule,
          today,
          to,
          {
            uidPrefix: `plan-${plan.id}-${slot.replace(':', '')}`,
            title,
            time: slot,
            durationMinutes: plan.unit === 'minutes' ? Math.max(5, Math.round(plan.amount)) : 10,
            alarmMinutesBefore: 0,
          },
          { hijriOffset },
        ),
      );
    }
  }
  return events.sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')));
}

export function planRemindersIcs(events: IcsEvent[], calendarName: string, now?: Date): string {
  return buildIcs({ calendarName, events, now });
}

/** The fields «تعديل» changes on a habit. Increasing stays with the step rule ({@link canIncrease} / `increase`). */
export interface PlanEdit {
  /** `HH:MM` times and/or prayer anchors («after-fajr»…), as the slot pickers give them. */
  slots: readonly (string | PrayerAnchor)[];
  activeDaysPerWeek: number;
  /** The everyday amount: the current one, or lower (practice-core `decreaseTo`, which restarts the hold). */
  amount: number;
}

/**
 * Applies an edit through practice-core: a lower amount goes through `decreaseTo`; times (and prayer anchors) and
 * active days are set and `updatedAt` becomes `now` so the edit syncs. Throws on a higher amount or an invalid result.
 */
export function editPlan(plan: Plan, edit: PlanEdit, today: LocalDate, now: IsoTime = nowIso()): Plan {
  const base = baseAmount(plan);
  if (edit.amount > base) throw new RangeError('Increase through the step rule');
  const lowered = edit.amount < base;
  const chosen = sortedSlots(edit.slots);
  const key = (choices: readonly string[]) => [...new Set(choices)].sort().join();
  const sameSlots = key(edit.slots) === key(slotChoices(plan));
  const changed = lowered || !sameSlots || edit.activeDaysPerWeek !== plan.activeDaysPerWeek;
  if (!changed) return plan;
  // «منهجية الزلّات»: a lower amount outside a relapse starts the habit anew (the old run is archived, not deleted).
  const lower = (p: Plan) => (p.method ? restartRun(p, today, { cause: 'change', amount: edit.amount }, now) : decreaseTo(p, edit.amount, today, now));
  const next: Plan = {
    ...(lowered ? lower(plan) : plan),
    activeDaysPerWeek: edit.activeDaysPerWeek,
    updatedAt: now,
  };
  if (!sameSlots) {
    next.slots = chosen.slots;
    if (chosen.slotAnchors) next.slotAnchors = chosen.slotAnchors;
    else delete next.slotAnchors;
  }
  const err = validatePlan(next);
  if (err) throw new RangeError(`Invalid plan: ${err}`);
  return next;
}

/** Amounts «تعديل» offers: the current everyday amount and the ladder values below it, largest first. */
export function lowerAmounts(plan: Plan): number[] {
  const base = baseAmount(plan);
  return [base, ...LADDER.filter((v) => v < base).reverse()];
}

/**
 * «يومي ثقيل» for every plan, for `today` only (`on`; practice-core `isEbbOn`), or back to the plans' own amounts the
 * same day. Turning it off leaves a plan without an ebb untouched (no needless edit to sync).
 */
export function setEbbForAll(store: Store, on: boolean, today: LocalDate): Store {
  return store.plans.reduce((next, plan) => {
    if (on) return updatePlan(next, plan.id, (p) => startEbb(p, today));
    return plan.ebb ? updatePlan(next, plan.id, (p) => endEbb(p)) : next;
  }, store);
}

/** «يومي ثقيل» is on today: every plan is lightened for `today` (an ebb from an earlier day is over). */
export function isEbbDay(plans: readonly Plan[], today: LocalDate): boolean {
  return plans.length > 0 && plans.every((plan) => isEbbOn(plan, today));
}
