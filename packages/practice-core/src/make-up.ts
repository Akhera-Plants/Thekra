/**
 * What becomes of a habit's day that passed without it (owner, 2026-12-22, in place of «القضاء إلى ظهر اليوم التالي»,
 * which was the text's limit for the night portion alone and had been spread over every habit). Each catalog habit says
 * which of two holds for it (`HabitMakeUp`, backend prisma/taxonomy/makeup.yaml):
 *
 * - `later`: the act itself may still be done, up to a limit of its own. The day then counts as kept, and the record
 *   keeps the day it was done on ({@link markMadeUp}).
 * - `substitute`: the day is over. It stays a slip, and the member may do another good deed so that he does not stop at
 *   the slip ({@link markReturned}); the record shows it as a return («عودة»), and nothing is repaired by it.
 *
 * A wrong done to someone (`isPeopleRight`) has neither of the two, and no rule in the catalog: the day stays as it was,
 * and what follows it is giving its owner what the member can of his right ({@link rightToGive}, {@link markRightGiven}).
 *
 * This is apart from entering late what was done on its own day: any day is entered within the one window of
 * `MethodConfig.graceDays` (`isDayEditable`, `streak.ts`), and that needs no rule here.
 *
 * Moments are local (`LocalDate` + `HH:MM`), never instants, so a change of time zone moves no window. Pure.
 */
import { planAsksOn, type PlanDayOptions } from './agenda.js';
import { dayLogState } from './day-log.js';
import { addDays, DEFAULT_REVIEW_DAY, diffDays, isValidDate, nowIso, weekday, type IsoTime, type LocalDate, type LocalTime } from './dates.js';
import { toHijri } from './hijri.js';
import { isForbiddenFastingDay } from './rules.js';
import { methodConfig, type MethodConfig } from './method-config.js';
import { CUSTOM_PERIODIC_KEY } from './periodic.js';
import { correctLog, isFastingPlan, isMadeUp, isPaused, isPeopleRight, madeUpOn, peopleRightDay, type MadeUp, type Plan } from './plan.js';
import { DEFAULT_PRAYER_TIMES, shiftTime, windowBounds, type PrayerTimesLookup } from './prayer.js';
import { requiredOnDay } from './day-state.js';
import { isOwnSin, type SinCategory } from './sin-program.js';
import type { Store } from './storage.js';
import { nextAskedOn } from './wird.js';

/** Where the time to make a day up starts, when that is not the end of the day itself. */
export const MAKE_UP_STARTS = ['dhuhr', 'next-sunrise'] as const;
/**
 * Where it ends: `asr` is the day's own; `next-*` the next day's; `week-end` the last day of the member's week;
 * `hijri-month-end` the last day of the Hijri month; `before-next-due` the day before the habit is asked again.
 */
export const MAKE_UP_ENDS = ['asr', 'next-fajr', 'next-dhuhr', 'week-end', 'hijri-month-end', 'before-next-due'] as const;
export type MakeUpStart = (typeof MAKE_UP_STARTS)[number];
export type MakeUpEnd = (typeof MAKE_UP_ENDS)[number];

export type MakeUpRule =
  | { kind: 'later'; from?: { event: MakeUpStart; minutes?: number }; until: { event: MakeUpEnd } | { days: number } }
  /** Catalog habit keys, the first one proposed first. */
  | { kind: 'substitute'; substitutes: string[] };

/** A catalog habit's rule with the line that goes with it. */
export type HabitMakeUp = MakeUpRule & {
  lineAr: string;
  lineEn: string;
  /** `text`: a text speaks of it (`evidence`, public Quote ids). `organizational`: our own arrangement, never said to be a ruling. */
  basis: 'text' | 'organizational';
  evidence: string[];
  /** The row waits for the sheikh: `line*` is the neutral line, and no time limit may be stated beside it. */
  suggested?: true;
};

/** The rule of a plan without one in the catalog (a habit the member wrote himself, an older catalog). */
export function defaultMakeUpRule(plan: Pick<Plan, 'habitKey'>): MakeUpRule {
  return { kind: 'later', until: plan.habitKey === CUSTOM_PERIODIC_KEY ? { event: 'before-next-due' } : { days: methodConfig().makeUpDays } };
}

export interface LocalMoment {
  date: LocalDate;
  time: LocalTime;
}

export interface MakeUpWindow {
  from: LocalMoment;
  /** The first moment after it. */
  until: LocalMoment;
  /** The last day it covers. */
  lastDay: LocalDate;
}

export interface MakeUpOptions extends PlanDayOptions {
  prayerTimesOn?: PrayerTimesLookup;
  /** The first day of the member's week (`HeartPrefs.reviewDay`). */
  reviewDay?: number;
  config?: MethodConfig;
}

const MIDNIGHT: LocalTime = '00:00';
const before = (a: LocalMoment, b: LocalMoment) => (a.date === b.date ? a.time < b.time : a.date < b.date);
const endOf = (date: LocalDate): LocalMoment => ({ date: addDays(date, 1), time: MIDNIGHT });

function lastHijriDay(date: LocalDate, offset: number): LocalDate {
  const { month } = toHijri(date, offset);
  let last = date;
  while (toHijri(addDays(last, 1), offset).month === month) last = addDays(last, 1);
  return last;
}

function endDay(end: Exclude<MakeUpEnd, 'asr' | 'next-fajr' | 'next-dhuhr'>, plan: Plan, date: LocalDate, opts: MakeUpOptions): LocalDate {
  const nextDay = addDays(date, 1);
  switch (end) {
    case 'week-end':
      return addDays(date, 6 - ((weekday(date) - (opts.reviewDay ?? DEFAULT_REVIEW_DAY) + 7) % 7));
    case 'hijri-month-end':
      return lastHijriDay(date, opts.hijriOffset ?? 0);
    case 'before-next-due': {
      const next = nextAskedOn(plan, nextDay, opts);
      // A habit asked every day still has the next day, as one the member wrote himself.
      return next === null || next === nextDay ? nextDay : addDays(next, -1);
    }
  }
}

/** When the act of `date` may be done after its day. */
export function makeUpWindow(rule: Extract<MakeUpRule, { kind: 'later' }>, plan: Plan, date: LocalDate, opts: MakeUpOptions = {}): MakeUpWindow {
  const times = (d: LocalDate) => opts.prayerTimesOn?.(d) ?? DEFAULT_PRAYER_TIMES;
  const nextDay = addDays(date, 1);
  const minutes = rule.from?.minutes ?? 0;
  let from = endOf(date);
  if (rule.from?.event === 'dhuhr') from = { date, time: shiftTime(times(date).dhuhr, minutes) };
  else if (rule.from) from = { date: nextDay, time: windowBounds({ from: 'sunrise', to: 'dhuhr', fromMinutes: minutes, anchors: [] }, times(nextDay)).from };
  let until: LocalMoment;
  if ('days' in rule.until) until = endOf(addDays(date, rule.until.days));
  else if (rule.until.event === 'asr') until = { date, time: times(date).asr };
  else if (rule.until.event === 'next-fajr') until = { date: nextDay, time: times(nextDay).fajr };
  else if (rule.until.event === 'next-dhuhr') until = { date: nextDay, time: times(nextDay).dhuhr };
  else until = endOf(endDay(rule.until.event, plan, date, opts));
  return { from, until, lastDay: until.time === MIDNIGHT ? addDays(until.date, -1) : until.date };
}

/** The days a month-long rule reads back: a Hijri month is at most 30. */
const LOOK_BACK_DAYS = 30;

/** Whether the rule lets several missed days be made up (three fasts of one month); any other only its last asked day. */
const holdsSeveralDays = (rule: MakeUpRule) => rule.kind === 'later' && 'event' in rule.until && rule.until.event === 'hijri-month-end';

function isMissed(store: Pick<Store, 'settings' | 'plans'>, plan: Plan, date: LocalDate, today: LocalDate, opts: MakeUpOptions): boolean {
  // A sin's day is missed once its slips are entered above the target, today's too.
  if (plan.unit === 'slips') return plan.slips?.[date] !== undefined && (plan.log[date] ?? 0) === 0 && planAsksOn(plan, date, opts);
  const state = dayLogState(store, plan, date, today, opts);
  return state === 'ask' || state === 'notDone' || state === 'markedNotDone';
}

/** What a missed day may still have. */
export type MakeUpOffered =
  | { kind: 'later'; date: LocalDate; window: MakeUpWindow; /** The act may be done now; false: only an act already done inside the window may be entered. */ isOpen: boolean }
  | { kind: 'substitute'; date: LocalDate; substitutes: string[] };

/**
 * What to offer for the plan now, or null: nothing missed, already made up, or its time is over. Only the last day the
 * habit was asked for: missed days never pile up. An excused, archived or unasked day is no missed day. Null for people's
 * rights ({@link rightToGive} answers for them).
 */
export function dayToMakeUp(
  store: Pick<Store, 'settings' | 'plans'>,
  plan: Plan,
  rule: MakeUpRule,
  now: LocalMoment,
  opts: MakeUpOptions = {},
): MakeUpOffered | null {
  if (isPeopleRight(plan)) return null;
  const today = now.date;
  const grace = (opts.config ?? methodConfig()).graceDays;
  const several = holdsSeveralDays(rule);
  for (let i = 0; i <= Math.max(LOOK_BACK_DAYS, grace); i++) {
    const date = addDays(today, -i);
    if (date < plan.createdOn) return null;
    if (rule.kind === 'later' && plan.unit !== 'slips') {
      const isSameDay = i === 0 && rule.from?.event === 'dhuhr' && dayLogState(store, plan, date, today, opts) === 'open';
      const missed = isSameDay || (i > 0 && isMissed(store, plan, date, today, opts));
      if (missed) {
        const window = makeUpWindow(rule, plan, date, opts);
        const isOpen = !before(now, window.from) && before(now, window.until);
        if (isOpen || (!isSameDay && before(window.from, now) && i <= grace)) return { kind: 'later', date, window, isOpen };
        if (!isSameDay && !several) return null;
      } else if (i > 0 && !several && (plan.log[date] ?? 0) > 0) return null;
      continue;
    }
    if (i > grace) return null;
    if (madeUpOn(plan, date)) return null;
    if (isMissed(store, plan, date, today, opts) && (i > 0 || plan.unit === 'slips')) {
      return { kind: 'substitute', date, substitutes: rule.kind === 'substitute' ? rule.substitutes : [] };
    }
    if (i > 0 && (plan.log[date] ?? 0) > 0) return null;
  }
  return null;
}

/**
 * The act of `date` was done on the later day `on`: the day is kept, and the record keeps `on`. `amount` is what was
 * done (less than the day asks is accepted; never more is asked); absent: what the day still lacks. Throws for a day in
 * the future, a fast on a day whose fast is forbidden, and a fast that already made up another day.
 */
export function markMadeUp(
  store: Pick<Store, 'settings' | 'plans'>,
  plan: Plan,
  date: LocalDate,
  input: { on: LocalDate; today: LocalDate; amount?: number },
  now: IsoTime = nowIso(),
): Plan {
  const { on, today } = input;
  if (plan.unit === 'slips') throw new RangeError('A slip is not made up: it is answered with a return');
  if (!isValidDate(date) || !isValidDate(on) || on < date || on > today) throw new RangeError('on must be from the day itself to today');
  if (isFastingPlan(plan)) {
    if (isForbiddenFastingDay(on, store.settings.hijriOffset ?? 0)) throw new RangeError('This day is not fasted');
    const isTaken = Object.entries(plan.madeUp ?? {}).some(([d, m]) => d !== date && m.on === on && m.by === undefined);
    if (isTaken || (on !== date && (plan.log[on] ?? 0) > 0)) throw new RangeError('This fast already counts for another day');
  }
  const held = plan.log[date] ?? 0;
  const amount = held + (input.amount ?? Math.max(0, requiredOnDay(store, plan, date) - held));
  if (!(amount > held)) throw new RangeError('amount must be above 0');
  return correctLog(plan, date, amount, now, { on });
}

/** Another good deed (`by`, a catalog habit's key) was done on `on` after the slip of `date`. The day stays a slip. */
export function markReturned(plan: Plan, date: LocalDate, input: { on: LocalDate; by: string; today: LocalDate }, now: IsoTime = nowIso()): Plan {
  const madeUp: MadeUp = { on: input.on, by: input.by };
  if (isPeopleRight(plan) !== (input.by === RIGHT_GIVEN)) throw new RangeError('A wrong done to someone is answered by giving him his right, and only that');
  if (input.on > input.today || !isMadeUp(madeUp, date)) throw new RangeError('Invalid return');
  if (isPeopleRight(plan) ? peopleRightDay(plan, date) !== 'happened' : (plan.log[date] ?? 0) > 0) throw new RangeError('The day is kept: it needs no return');
  if (plan.unit === 'slips' && plan.slips?.[date] === undefined) throw new RangeError('The day has no slip');
  return correctLog(plan, date, 0, now, madeUp);
}

/**
 * {@link MadeUp.by} for «أدّيت ما استطعت من حقه»: no deed of the catalog, but the owner's right given as far as the
 * member could. In a private program it goes in `annotateCheckIn(…, { returned: { on, by: RIGHT_GIVEN } })`.
 */
export const RIGHT_GIVEN = 'right-given';

/**
 * The last day a wrong happened, among the days that can still be entered, that is not marked {@link RIGHT_GIVEN} yet;
 * null when none, and for any other habit.
 */
export function rightToGive(plan: Plan, today: LocalDate, config: MethodConfig = methodConfig()): LocalDate | null {
  if (!isPeopleRight(plan) || isPaused(plan)) return null;
  for (let i = 0; i <= config.graceDays; i++) {
    const date = addDays(today, -i);
    if (peopleRightDay(plan, date) === 'happened' && !madeUpOn(plan, date)) return date;
  }
  return null;
}

/** «أدّيت ما استطعت من حقه», for any day it happened on. The day stays as it was; {@link unmarkMadeUp} takes it back. */
export function markRightGiven(plan: Plan, date: LocalDate, input: { on: LocalDate; today: LocalDate }, now: IsoTime = nowIso()): Plan {
  return markReturned(plan, date, { ...input, by: RIGHT_GIVEN }, now);
}

/** Takes back {@link markMadeUp} or {@link markReturned}: the day is «لم أفعل» again. A day without either comes back unchanged. */
export function unmarkMadeUp(plan: Plan, date: LocalDate, now: IsoTime = nowIso()): Plan {
  return madeUpOn(plan, date) ? correctLog(plan, date, 0, now) : plan;
}

/** Returns an English error message for a rule (the catalog's reader), or `null`. Substitute keys are checked by the caller. */
export function validateMakeUpRule(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return 'the rule must be an object';
  const r = raw as Record<string, unknown>;
  if (r.kind === 'substitute') {
    return Array.isArray(r.substitutes) && r.substitutes.length > 0 && r.substitutes.every((k) => typeof k === 'string') ? null : 'a substitute rule lists habit keys';
  }
  if (r.kind !== 'later') return 'kind must be later or substitute';
  const from = r.from as Record<string, unknown> | undefined;
  if (from !== undefined && !(MAKE_UP_STARTS as readonly unknown[]).includes(from.event)) return `from.event must be one of ${MAKE_UP_STARTS.join(', ')}`;
  if (from?.minutes !== undefined && !(Number.isInteger(from.minutes) && (from.minutes as number) >= 0 && (from.minutes as number) <= 120)) return 'from.minutes must be 0–120';
  const until = r.until as Record<string, unknown> | undefined;
  const isDays = Number.isInteger(until?.days) && (until?.days as number) >= 1 && (until?.days as number) <= 30;
  return isDays || (MAKE_UP_ENDS as readonly unknown[]).includes(until?.event) ? null : `until must be days 1–30 or one of ${MAKE_UP_ENDS.join(', ')}`;
}

// ── «عودة» after a sin ──────────────────────────────────────────────────────────────────────────────────────────

/** What the catalog says about answering a sin (makeup.yaml): never a make-up, a return the member chooses. */
export interface SinReturns {
  /** The meaning of the conditions of repentance; shown with an-Nawawi's words (`common.peopleRightsRuling`). */
  lineAr: string;
  lineEn: string;
  /** Habit keys every sin offers. */
  choices: string[];
  /** By sin slug: the deed proposed first, and a line of its own for a duty left undone. A sin not here waits for the sheikh. */
  sins: Record<string, { suggested?: string; lineAr?: string; lineEn?: string }>;
}

export interface ReturnOffer {
  lineAr: string;
  lineEn: string;
  /** Habit keys, the suggestion first. The member may also choose none. */
  choices: string[];
}

/**
 * The good deeds to offer after a fall in a program, or null: for a sin whose ruling waits for the sheikh, and for one
 * that wronged someone, whose return is giving him his right ({@link RIGHT_GIVEN}).
 */
export function returnOffer(returns: SinReturns | undefined, program: { sinSlug: string; category: SinCategory }): ReturnOffer | null {
  if (isPeopleRight(program)) return null;
  const { sinSlug } = program;
  const sin = returns && Object.hasOwn(returns.sins, sinSlug) ? returns.sins[sinSlug] : undefined;
  if (!returns || (!sin && !isOwnSin(sinSlug))) return null;
  const choices = [...new Set([...(sin?.suggested ? [sin.suggested] : []), ...returns.choices])];
  return { lineAr: sin?.lineAr ?? returns.lineAr, lineEn: sin?.lineEn ?? returns.lineEn, choices };
}
