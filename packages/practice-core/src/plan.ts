/**
 * «أعِنّي على طاعة»: small, consistent deeds with guards against «وحش الزيادة» (the urge to increase too fast).
 *
 * Numbers come from the lecture analysis, docs/research/anas-sheikh-akrim/4EkrbmmIlno-analysis.md §4:
 * - start very small: 2 minutes for someone far from the habit, 5 for someone near (س 858–867);
 * - hold the start for about a month before any increase (س 863–866), then climb one small step at a time
 *   (5 → 7 → 10 → 15, never 5 → 15; س 889–891) up to a ceiling (س 892–912);
 * - 4–5 active days a week, 2–3 at the beginning (س 990–992, 1137, 1147); at least two time slots (س 1019–1042);
 * - same-day make-up, any amount counts («خربانة؟ صلّحها», س 434–449, 1028–1060);
 * - a missed day is never doubled the next day (س 1129–1136);
 * - adherence: ≥ 75% excellent, 50–70% fine at the beginning (س 1246–1251);
 * - ebb of the heart: lighten, never stop (س 1195–1219). «يومي ثقيل» is one day: an ebb applies only on its own
 *   `since` date and ends by itself (owner decision 2026-10-31); seasons (Ramadan): increase, then return without
 *   counting it as failure (س 948–966);
 * - after a relapse cut the goal by 50–80% (س 1442–1460);
 * - obligations come first; free time is usually 2–5 hours (س 1332–1376).
 *
 * Every function is pure: plans are never mutated, new objects are returned.
 *
 * Sync (Store v2): helpers that change the plan's own fields take `now` and set `updatedAt`, the version used for
 * last-writer-wins. Two kinds of change deliberately do NOT touch `updatedAt`:
 * - `logDone` and `correctLog`: logs sync per day on their own rule (see {@link mergeLogEntry}), so logging never
 *   overwrites a plan edit made on another device;
 * - `normalize`: the end of a season is derived from the date, every device reaches the same result on its own.
 */
import {
  addDays,
  diffDays,
  isIsoTime,
  isValidDate,
  isValidTime,
  isoMillis,
  maxDate,
  nowIso,
  toDayNumber,
  fromDayNumber,
  type IsoTime,
  type LocalDate,
  type LocalTime,
} from './dates.js';
import { isDue, isForbiddenFastingDay, isHijriRule, validateRule, type Rule, type RuleOptions } from './rules.js';
import { isPrayerAnchor, resolveAnchor, windowBounds, DEFAULT_ANCHOR_TIMES, type DeedWindow, type PrayerAnchor, type PrayerTimes } from './prayer.js';
import { firstMilestone, lastMilestone, methodConfig } from './method-config.js';
import type { SinProgram } from './sin-program.js';

/**
 * `slips` (owner 2026-12-21, «منهجية الزلّات»): a daily habit of leaving a sin (الصدق counts lies): the member enters
 * at the end of the day how many times he slipped; `amount` is always 1 and `log` keeps its meaning «يوم محفوظ» (1 when
 * the slips stayed within the near target, a corrected 0 when they went over), the count itself is in {@link Plan.slips}.
 * Older clients do not know the unit and leave such a plan out of view without touching it.
 */
export type PlanUnit = 'minutes' | 'count' | 'times' | 'slips';
export const PLAN_UNITS: readonly PlanUnit[] = ['minutes', 'count', 'times', 'slips'];

export interface Plan {
  /** Client UUID. */
  id: string;
  /** Catalog habit key (e.g. 'duha'), when the plan came from the catalog. */
  habitKey?: string;
  deedSlug: string;
  title: string;
  unit: PlanUnit;
  /** The amount per active day. During a season this is the season amount (see `season.previous`). */
  amount: number;
  /** Optional upper bound the plan never climbs past. */
  ceiling?: number;
  /** 2…7. */
  activeDaysPerWeek: number;
  /** Reminder times, `HH:MM`, at least one (the lecture recommends two or more). */
  slots: LocalTime[];
  /**
   * Phase 6: a prayer anchor per slot (same length as `slots`), `null` for a fixed time. An anchored slot keeps the
   * anchor's default time in `slots` (older clients, the calendar file); {@link planSlotTimes} resolves it from the
   * day's prayer times. Absent on plans without anchors.
   */
  slotAnchors?: (PrayerAnchor | null)[];
  createdOn: LocalDate;
  /** The day `amount` last changed through {@link increase} or {@link decreaseTo}. */
  amountChangedOn: LocalDate;
  /** Amount done per local date. Partial amounts on the same day add up. 0 only for a day cleared by {@link correctLog}. */
  log: Record<LocalDate, number>;
  /**
   * Days whose amount was set by {@link correctLog} (undo of «تمّ», or a wrong amount fixed), with the time of the
   * correction. A correction beats any amount logged before it on another device ({@link mergeLogEntry}).
   */
  logCorrectedAt?: Record<LocalDate, IsoTime>;
  /** Days made up after they passed, or answered with a good deed («عودة»): `make-up.ts`. Read with {@link madeUpOn}. */
  madeUp?: Record<LocalDate, MadeUp>;
  /** «إدبار»: a low period; the plan asks only for a token amount while it lasts. */
  ebb?: { since: LocalDate };
  /** A season (e.g. Ramadan) with a higher amount until `until`, then back to `previous`. */
  season?: { amount: number; until: LocalDate; previous: number };
  /** Optional schedule of active days (the server stores it as `rule`). */
  rule?: Rule;
  /**
   * «أوقِف مؤقتًا»: the plan asks for nothing from this day on (no reminders, not in the limits or the streak); its
   * history is kept. Set by {@link pausePlan}; {@link resumePlan} sets {@link resumedOn} and keeps this date, so the
   * paused days stay out of the streak after the plan is resumed.
   */
  pausedOn?: LocalDate;
  /** The day the last pause ended («استأنف»). Only with {@link pausedOn}, never before it. */
  resumedOn?: LocalDate;
  /**
   * «عادة راسخة»: the user moved the habit out of the saplings ({@link graduationReady}, offered and never automatic).
   * Still tracked and asked; it does not count toward the three saplings and reminds in one slot only.
   */
  establishedOn?: LocalDate;
  /**
   * «حلقة العادة» (2026-11-01): one or more loops the member built for this habit with the habit-loop builder. Absent
   * when none. Synced with the plan (part of its last-writer-wins content); see {@link HabitLoop}.
   */
  loops?: HabitLoop[];
  /**
   * «القدر الأدنى» (round 6, §2): the amount the member set as the least he will do on a hard day, never lowered further.
   * On «يومي ثقيل» / a hard «حال يومي» the plan asks exactly this ({@link minimumOf}); {@link decreaseTo} never goes
   * below it. Positive and not above the everyday amount. Absent: the old «أقل ما يمكن» ({@link EBB_AMOUNT}).
   */
  minimum?: number;
  /**
   * Round 6: the amount the plan started with ({@link createPlan}). A restore after a long archive goes back to it
   * ({@link restartProgress}). Absent on plans made before round 6.
   */
  startAmount?: number;
  /**
   * Round 6: the day the habit's progress started again after more than `archiveResetDays` days in the archive.
   * Kept days, the per-habit streak, completion and milestones count from here; the log before it stays (history).
   */
  restartedOn?: LocalDate;
  /**
   * Owner 2026-12-21: the minutes one unit of the habit takes (two rak'ahs, one call…), the catalog's estimate or the
   * member's own, so {@link dailyLoad} can weigh habits not counted in minutes. Absent: the habit takes no time of its
   * own (a manner of the day), or a plan from before. Never on a `minutes` plan, whose amount is already its time.
   */
  unitMinutes?: number;
  /**
   * «منهجية الزلّات» (owner 2026-12-21): the daily method of slips, relapse and milestones (`habit-method.ts`). Set on
   * every daily habit by the clients (a new one at its start, an existing one on the day of the update). Absent on a
   * habit that is not daily, and on data from before. The server keeps it when an older client sends the plan without it.
   */
  method?: HabitMethod;
  /** `slips` plans: the slips entered per day, beside `log` (a day in here always has a `log` entry). */
  slips?: Record<LocalDate, number>;
  /** ISO time of the last local edit of the plan's own fields (not its log). Set by the helpers; v1 data gets it on upgrade. */
  updatedAt?: IsoTime;
}

/** Why a run ended: a relapse (with the reason the member picked), or a change of the amount that starts anew. */
export const RELAPSE_REASONS = ['busy', 'forgot', 'weak', 'heavy', 'other'] as const;
export type RelapseReason = (typeof RELAPSE_REASONS)[number];

/** One archived run of a habit («الدورة»): kept, never deleted, with its performed days still shown. */
export interface MethodRun {
  from: LocalDate;
  to: LocalDate;
  /** The days performed in it (the milestone count). */
  performed: number;
  cause: 'relapse' | 'change';
  reason?: RelapseReason;
  /** The first judged day of the run when later than `from` (a habit that took the method on the update day). */
  judgedFrom?: LocalDate;
}

/** A season («زيادة الموسم») that ran on a method habit, kept so its days are still judged by it after it ends. */
export interface MethodSeason {
  from: LocalDate;
  until: LocalDate;
  amount: number;
}

/** The method's own data on a plan (see {@link Plan.method}). */
export interface HabitMethod {
  /** Slips are judged from this day: the start of a new habit, or the day an existing habit took the method. */
  from: LocalDate;
  /** The current run's first day: the 30-day windows and the milestones count from it. */
  runFrom: LocalDate;
  /** The count the member gave at the start («عددك الآن»). Shown, never judged. */
  current?: number;
  /**
   * `slips` plans: the most slips a day that keeps it. 0 for every sin from its first day (owner, 2026-12-22); above 0
   * only while the member is on a middle step he opened himself (`habit-method.ts` `setStep`).
   */
  target?: number;
  /** The middle step's last day, when the member gave it a length: past it he is asked to go down (`stepStatus`). */
  stepUntil?: LocalDate;
  seasons?: MethodSeason[];
  runs?: MethodRun[];
}

/** The most archived runs and seasons a plan keeps (the oldest go first). */
export const MAX_METHOD_RUNS = 24;
export const MAX_METHOD_SEASONS = 12;
/** The most slips one day can hold. */
export const MAX_DAY_SLIPS = 999;

const isCount = (v: unknown, max = MAX_DAY_SLIPS): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;

/** Returns an English error message for a plan's `method`, or `null`. */
export function validateHabitMethod(method: unknown): string | null {
  if (!isRecord(method)) return 'method must be an object';
  if (!isValidDate(method.from) || !isValidDate(method.runFrom)) return 'method.from and method.runFrom must be YYYY-MM-DD';
  if (method.current !== undefined && !isCount(method.current)) return 'method.current must be a whole number 0–999';
  if (method.target !== undefined && !isCount(method.target)) return 'method.target must be a whole number 0–999';
  if (method.stepUntil !== undefined && !isValidDate(method.stepUntil)) return 'method.stepUntil must be YYYY-MM-DD';
  if (method.seasons !== undefined) {
    if (!Array.isArray(method.seasons) || method.seasons.length > MAX_METHOD_SEASONS) return `method.seasons must hold at most ${MAX_METHOD_SEASONS}`;
    for (const x of method.seasons) {
      if (!isRecord(x) || !isValidDate(x.from) || !isValidDate(x.until) || !isPositive(x.amount)) return 'method.seasons entries must be {from, until, amount}';
    }
  }
  if (method.runs !== undefined) {
    if (!Array.isArray(method.runs) || method.runs.length > MAX_METHOD_RUNS) return `method.runs must hold at most ${MAX_METHOD_RUNS}`;
    for (const r of method.runs) {
      if (!isRecord(r) || !isValidDate(r.from) || !isValidDate(r.to) || !isCount(r.performed, 100000)) return 'method.runs entries must be {from, to, performed}';
      if (r.cause !== 'relapse' && r.cause !== 'change') return 'method.runs cause must be relapse or change';
      if (r.reason !== undefined && !(RELAPSE_REASONS as readonly unknown[]).includes(r.reason)) return 'method.runs reason is unknown';
      if (r.judgedFrom !== undefined && !isValidDate(r.judgedFrom)) return 'method.runs judgedFrom must be YYYY-MM-DD';
    }
  }
  return null;
}

/** A copy in the canonical field order (Postgres `jsonb` reorders object keys). */
export function cloneHabitMethod(m: HabitMethod): HabitMethod {
  const out: HabitMethod = { from: m.from, runFrom: m.runFrom };
  if (m.current !== undefined) out.current = m.current;
  if (m.target !== undefined) out.target = m.target;
  if (m.stepUntil !== undefined) out.stepUntil = m.stepUntil;
  if (m.seasons !== undefined && m.seasons.length > 0) out.seasons = m.seasons.map((x) => ({ from: x.from, until: x.until, amount: x.amount }));
  if (m.runs !== undefined && m.runs.length > 0) {
    out.runs = m.runs.map((r) => ({
      from: r.from,
      to: r.to,
      performed: r.performed,
      cause: r.cause,
      ...(r.reason !== undefined ? { reason: r.reason } : {}),
      ...(r.judgedFrom !== undefined ? { judgedFrom: r.judgedFrom } : {}),
    }));
  }
  return out;
}

/**
 * «حلقة العادة»: the member's own answers to the template questions of the habit-loop builder. Free text written by
 * the member (shown back only to them); never a religious text.
 */
export interface HabitLoop {
  /** Client id, unique within the plan (a UUID is fine): 1–64 characters of `A–Z a–z 0–9 _ -`. */
  id: string;
  /** «الإشارة»: when / where the habit starts (after which prayer, in which place). */
  cue: string;
  /** «الرغبة / النية»: what the member wants from it, the intention. */
  craving: string;
  /** «الفعل»: the routine itself. Not empty. */
  routine: string;
  /** «المكافأة»: what follows and makes it worth repeating. */
  reward: string;
  /** «ما الذي يعيقك؟» (optional). */
  obstacle?: string;
  /** «خطة إن عاق»: if … then … (optional). */
  ifThen?: string;
  /** When this loop was last edited (ISO time, kept exactly as written). */
  updatedAt: IsoTime;
}

/** At most this many loops per habit. */
export const MAX_HABIT_LOOPS = 5;
/** Characters per loop answer. */
export const MAX_LOOP_TEXT = 300;
const LOOP_ID = /^[A-Za-z0-9_-]{1,64}$/;
const LOOP_TEXT_FIELDS = ['cue', 'craving', 'routine', 'reward'] as const;
const LOOP_OPTIONAL_FIELDS = ['obstacle', 'ifThen'] as const;

/** Returns an English error message for one habit loop, or `null`. Unknown fields are ignored ({@link cloneHabitLoop} drops them). */
export function validateHabitLoop(loop: unknown): string | null {
  if (typeof loop !== 'object' || loop === null || Array.isArray(loop)) return 'loop must be an object';
  const l = loop as Record<string, unknown>;
  if (typeof l.id !== 'string' || !LOOP_ID.test(l.id)) return 'loop id must be 1–64 characters of A–Z a–z 0–9 _ -';
  for (const k of LOOP_TEXT_FIELDS) {
    if (typeof l[k] !== 'string' || (l[k] as string).length > MAX_LOOP_TEXT) return `loop ${k} must be a string of at most ${MAX_LOOP_TEXT} characters`;
  }
  if ((l.routine as string).trim().length === 0) return 'loop routine must not be empty';
  for (const k of LOOP_OPTIONAL_FIELDS) {
    if (l[k] !== undefined && (typeof l[k] !== 'string' || (l[k] as string).length > MAX_LOOP_TEXT)) {
      return `loop ${k} must be a string of at most ${MAX_LOOP_TEXT} characters`;
    }
  }
  if (!isIsoTime(l.updatedAt)) return 'loop updatedAt must be an ISO time';
  return null;
}

/** Returns an English error message for a plan's `loops`, or `null` (at most {@link MAX_HABIT_LOOPS}, unique ids). */
export function validateHabitLoops(loops: unknown): string | null {
  if (!Array.isArray(loops)) return 'loops must be an array';
  if (loops.length > MAX_HABIT_LOOPS) return `loops must hold at most ${MAX_HABIT_LOOPS} loops`;
  const ids = new Set<string>();
  for (const loop of loops) {
    const e = validateHabitLoop(loop);
    if (e) return e;
    const id = (loop as HabitLoop).id;
    if (ids.has(id)) return 'loop ids must be unique';
    ids.add(id);
  }
  return null;
}

/** A copy with the fields in their canonical order (the order the sync content uses). */
export function cloneHabitLoop(loop: HabitLoop): HabitLoop {
  return {
    id: loop.id,
    cue: loop.cue,
    craving: loop.craving,
    routine: loop.routine,
    reward: loop.reward,
    ...(loop.obstacle !== undefined ? { obstacle: loop.obstacle } : {}),
    ...(loop.ifThen !== undefined ? { ifThen: loop.ifThen } : {}),
    updatedAt: loop.updatedAt,
  };
}

/** The answers of a loop, without its id and time. */
export type HabitLoopInput = Omit<HabitLoop, 'id' | 'updatedAt'>;

function withLoops(plan: Plan, loops: HabitLoop[], now: IsoTime): Plan {
  const copy: Plan = { ...plan, updatedAt: now };
  if (loops.length > 0) copy.loops = loops;
  else delete copy.loops;
  const err = validatePlan(copy);
  if (err) throw new RangeError(`Invalid plan: ${err}`);
  return copy;
}

const loopText = (input: Partial<HabitLoopInput>, base?: HabitLoop): HabitLoopInput => {
  const out: HabitLoopInput = {
    cue: input.cue ?? base?.cue ?? '',
    craving: input.craving ?? base?.craving ?? '',
    routine: input.routine ?? base?.routine ?? '',
    reward: input.reward ?? base?.reward ?? '',
  };
  const obstacle = 'obstacle' in input ? input.obstacle : base?.obstacle;
  const ifThen = 'ifThen' in input ? input.ifThen : base?.ifThen;
  if (obstacle !== undefined && obstacle !== '') out.obstacle = obstacle;
  if (ifThen !== undefined && ifThen !== '') out.ifThen = ifThen;
  return out;
};

/** Adds a loop to the habit (the plan's `updatedAt` too). Throws on an invalid loop, a used id or more than 5 loops. */
export function addHabitLoop(plan: Plan, id: string, input: HabitLoopInput, now: IsoTime = nowIso()): Plan {
  if ((plan.loops ?? []).some((l) => l.id === id)) throw new RangeError('A loop with this id exists');
  return withLoops(plan, [...(plan.loops ?? []), cloneHabitLoop({ id, ...loopText(input), updatedAt: now })], now);
}

/** Changes the given answers of one loop (an empty `obstacle` / `ifThen` clears it). Throws when the loop is unknown. */
export function updateHabitLoop(plan: Plan, id: string, patch: Partial<HabitLoopInput>, now: IsoTime = nowIso()): Plan {
  const loops = plan.loops ?? [];
  const base = loops.find((l) => l.id === id);
  if (!base) throw new RangeError('No loop with this id');
  return withLoops(plan, loops.map((l) => (l.id === id ? cloneHabitLoop({ id, ...loopText(patch, base), updatedAt: now }) : l)), now);
}

/** Removes one loop. No-op data (same plan) when the loop is unknown. */
export function removeHabitLoop(plan: Plan, id: string, now: IsoTime = nowIso()): Plan {
  const loops = plan.loops ?? [];
  if (!loops.some((l) => l.id === id)) return plan;
  return withLoops(plan, loops.filter((l) => l.id !== id), now);
}

/** The only amounts a plan climbs through. Used for minutes and for count/times units alike. */
export const LADDER: readonly number[] = [1, 2, 3, 5, 7, 10, 15, 20, 25, 30, 40, 45, 60];
/** During an ebb the plan asks for this much (or less when the plan amount is already smaller). */
export const EBB_AMOUNT = 2;
/** The most minutes one unit of a habit may take ({@link Plan.unitMinutes}). */
export const MAX_UNIT_MINUTES = 600;
/**
 * The limits the server holds a synced plan to (`practice-sync.ts`), so a plan the clients create always syncs (round 9,
 * ش-12): amounts, a title, kebab-case slugs, reminder times, and no habit begun before {@link PLAN_EARLIEST_DAY}.
 */
export const MAX_PLAN_AMOUNT = 100_000;
export const MAX_PLAN_TITLE = 200;
export const MAX_PLAN_SLUG = 100;
export const MAX_PLAN_SLOTS = 12;
export const PLAN_EARLIEST_DAY: LocalDate = '2020-01-01';
const PLAN_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isPlanSlug(v: unknown): boolean {
  return typeof v === 'string' && v.length <= MAX_PLAN_SLUG && PLAN_SLUG.test(v);
}

function isPlanAmount(v: unknown): v is number {
  return isPositive(v) && v <= MAX_PLAN_AMOUNT;
}
/** The most minutes «وقتها المتوقع» in «أضف» takes for one habit (owner round 8, W2). */
export const MAX_HABIT_MINUTES = 180;

/** «كم دقيقة حرة لديك في اليوم؟»: the choices of the first habit's question and of the settings row. */
export const FREE_MINUTE_CHOICES: readonly number[] = [30, 60, 90, 120, 180, 300];
/**
 * The free-minutes slider (owner notes on #56): its ends and step. {@link FREE_MINUTE_CHOICES} are its magnets
 * ({@link snapFreeMinutes}); a value between them stays where it is let go.
 */
export const FREE_MINUTES_SLIDER = { min: 15, max: 300, step: 5, pull: 7 } as const;
/**
 * A dragged free-minutes value: inside the slider and on its step, pulled to a {@link FREE_MINUTE_CHOICES} point within
 * `FREE_MINUTES_SLIDER.pull` minutes of it.
 */
export function snapFreeMinutes(minutes: number): number {
  const { min, max, step, pull } = FREE_MINUTES_SLIDER;
  const stepped = Math.min(max, Math.max(min, Math.round(minutes / step) * step));
  const magnet = FREE_MINUTE_CHOICES.find((choice) => Math.abs(choice - minutes) <= pull);
  return magnet ?? stepped;
}

/** The next {@link FREE_MINUTE_CHOICES} point above (`1`) or below (`-1`) `minutes`, else the slider's end. */
export function adjacentFreeChoice(minutes: number, direction: 1 | -1): number {
  const { min, max } = FREE_MINUTES_SLIDER;
  if (direction === 1) return FREE_MINUTE_CHOICES.find((choice) => choice > minutes) ?? max;
  return [...FREE_MINUTE_CHOICES].reverse().find((choice) => choice < minutes) ?? min;
}

/**
 * How a prayer habit counts its unit in rak'ahs: `pairs` (Duha, the night prayer: one unit is two rak'ahs, so the
 * amount is always even: 2, 4, 6…) or `odd` (Witr: 1, 3, 5…). The stored amount stays the unit count.
 */
export type RakahCount = 'pairs' | 'odd';

export function rakahsOf(amount: number, rakah: RakahCount): number {
  if (amount <= 0) return 0;
  return rakah === 'pairs' ? amount * 2 : amount * 2 - 1;
}

/** «ركعة واحدة», «ركعتان», «4 ركعات», «12 ركعة»; "1 rak'ah", "4 rak'ahs". Western digits. */
export function formatRakahs(n: number, lang: 'ar' | 'en'): string {
  if (lang === 'en') return n === 1 ? "1 rak'ah" : `${n} rak'ahs`;
  if (n === 0) return '0 ركعة';
  if (n === 1) return 'ركعة واحدة';
  if (n === 2) return 'ركعتان';
  return n <= 10 ? `${n} ركعات` : `${n} ركعة`;
}

/**
 * Arabic counted nouns the catalog's unit labels start with: one, two, the plural after 3–10, and the singular
 * after 11–99 (accusative: «يومًا»). From 100 the noun itself follows («100 يوم»).
 */
const ARABIC_COUNTED: Record<string, readonly [string, string, string, string]> = {
  دقيقة: ['دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة'],
  مرة: ['مرة واحدة', 'مرتان', 'مرات', 'مرة'],
  يوم: ['يوم واحد', 'يومان', 'أيام', 'يومًا'],
  زيارة: ['زيارة واحدة', 'زيارتان', 'زيارات', 'زيارة'],
};

/** «دقيقتان», «5 دقائق», «20 دقيقة», «يومان», «15 يومًا»; «3 مرات في اليوم». Null when the noun is not known. */
function arabicCounted(amount: number, label: string): string | null {
  const [noun, ...rest] = label.split(' ');
  const forms = ARABIC_COUNTED[noun ?? ''];
  if (!forms || amount < 1) return null;
  const tail = rest.length > 0 ? ` ${rest.join(' ')}` : '';
  if (amount === 1) return forms[0] + tail;
  if (amount === 2) return forms[1] + tail;
  const lastTwo = amount % 100;
  const counted = lastTwo >= 3 && lastTwo <= 10 ? forms[2] : lastTwo >= 11 ? forms[3] : noun;
  return `${amount} ${counted}${tail}`;
}

/** "once", "3 times a day", "1 minute": English labels that start with "times" or "minutes". Null otherwise. */
function englishCounted(amount: number, label: string): string | null {
  const [noun, ...rest] = label.split(' ');
  const tail = rest.length > 0 ? ` ${rest.join(' ')}` : '';
  if (noun === 'times') return amount === 1 ? `once${tail}` : `${amount} times${tail}`;
  if (noun === 'minutes') return amount === 1 ? `1 minute${tail}` : `${amount} minutes${tail}`;
  return null;
}

/**
 * A plan amount as people say it: «20 دقيقة», «3 مرات», «صدقة» (one `times` unit whose label names it),
 * «2 × صدقة», and rak'ahs counted out («4 ركعات») for prayer habits. Western digits.
 */
export function formatPlanAmount(
  amount: number,
  unit: PlanUnit,
  label: string,
  lang: 'ar' | 'en',
  rakah?: RakahCount,
): string {
  if (rakah) return formatRakahs(rakahsOf(amount, rakah), lang);
  const n = String(amount);
  if (!label) return n;
  const counted = lang === 'ar' ? arabicCounted(amount, label) : englishCounted(amount, label);
  if (counted) return counted;
  if (unit === 'times') return amount === 1 ? label : `${n} × ${label}`;
  return `${n} ${label}`;
}

export function startSuggestion(distance: 'far' | 'near'): number {
  return distance === 'far' ? 2 : 5;
}

/** The next ladder value above `amount`, or `null` at the top. Off-ladder amounts go to the next ladder value. */
export function nextStep(amount: number): number | null {
  for (const v of LADDER) if (v > amount) return v;
  return null;
}

/** The largest ladder value ≤ 40% of `amount` (a 60% cut, inside the lecture's 50–80%), at least 1. */
export function relapseSuggestion(amount: number): number {
  const target = amount * methodConfig().relapseShare;
  let best = LADDER[0] ?? 1;
  for (const v of LADDER) if (v <= target) best = v;
  return best;
}

function isPositive(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

/** Returns an English error message, or `null` when the plan is well-formed. Accepts any input. */
export function validatePlan(plan: unknown): string | null {
  if (typeof plan !== 'object' || plan === null) return 'plan must be an object';
  const p = plan as Record<string, unknown>;
  if (p.habitKey !== undefined && !isPlanSlug(p.habitKey)) return 'habitKey must be a kebab-case key';
  if (p.rule !== undefined) {
    const e = validateRule(p.rule);
    if (e) return `rule: ${e}`;
  }
  if (p.updatedAt !== undefined && !isIsoTime(p.updatedAt)) return 'updatedAt must be an ISO time';
  for (const k of ['id', 'deedSlug', 'title'] as const) {
    if (typeof p[k] !== 'string' || (p[k] as string).length === 0) return `${k} must be a non-empty string`;
  }
  if ((p.title as string).length > MAX_PLAN_TITLE) return `title must be at most ${MAX_PLAN_TITLE} characters`;
  if (!isPlanSlug(p.deedSlug)) return 'deedSlug must be a kebab-case slug';
  if (!(PLAN_UNITS as readonly unknown[]).includes(p.unit)) return 'unit must be minutes|count|times|slips';
  if (!isPlanAmount(p.amount)) return `amount must be a number above 0 and at most ${MAX_PLAN_AMOUNT}`;
  if (p.ceiling !== undefined && !isPlanAmount(p.ceiling)) return `ceiling must be a number above 0 and at most ${MAX_PLAN_AMOUNT}`;
  if (typeof p.activeDaysPerWeek !== 'number' || !Number.isInteger(p.activeDaysPerWeek) || p.activeDaysPerWeek < 1 || p.activeDaysPerWeek > 7) {
    return 'activeDaysPerWeek must be an integer 1–7';
  }
  if (!Array.isArray(p.slots) || p.slots.length === 0 || !p.slots.every(isValidTime)) {
    return 'slots must be a non-empty array of HH:MM';
  }
  if (p.slots.length > MAX_PLAN_SLOTS) return `slots must hold at most ${MAX_PLAN_SLOTS} times`;
  if (p.slotAnchors !== undefined) {
    const a = p.slotAnchors;
    if (!Array.isArray(a) || a.length !== (p.slots as unknown[]).length || !a.every((x) => x === null || isPrayerAnchor(x))) {
      return 'slotAnchors must list a prayer anchor or null for each slot';
    }
  }
  if (!isValidDate(p.createdOn)) return 'createdOn must be YYYY-MM-DD';
  if (p.createdOn < PLAN_EARLIEST_DAY) return `createdOn must not be before ${PLAN_EARLIEST_DAY}`;
  if (!isValidDate(p.amountChangedOn)) return 'amountChangedOn must be YYYY-MM-DD';
  if (typeof p.log !== 'object' || p.log === null || Array.isArray(p.log)) return 'log must be an object';
  const corrected = p.logCorrectedAt;
  if (corrected !== undefined) {
    if (typeof corrected !== 'object' || corrected === null || Array.isArray(corrected)) return 'logCorrectedAt must be an object';
    for (const [d, t] of Object.entries(corrected)) {
      if (!isValidDate(d) || !isIsoTime(t)) return 'logCorrectedAt entries must map YYYY-MM-DD to an ISO time';
    }
  }
  if (p.madeUp !== undefined) {
    if (!isRecord(p.madeUp)) return 'madeUp must be an object';
    for (const [d, v] of Object.entries(p.madeUp)) if (!isMadeUp(v, d)) return 'madeUp entries must map YYYY-MM-DD to {on, by?}';
  }
  for (const [d, v] of Object.entries(p.log)) {
    if (!isValidDate(d)) return 'log entries must map YYYY-MM-DD to a positive number';
    const fixed = (corrected as Record<string, unknown> | undefined)?.[d] !== undefined;
    if (!isPositive(v) && !(fixed && v === 0)) return 'log entries must map YYYY-MM-DD to a positive number';
  }
  if (p.ebb !== undefined) {
    const e = p.ebb as Record<string, unknown> | null;
    if (typeof e !== 'object' || e === null || !isValidDate(e.since)) return 'ebb.since must be YYYY-MM-DD';
  }
  if (p.season !== undefined) {
    const s = p.season as Record<string, unknown> | null;
    if (typeof s !== 'object' || s === null || !isPositive(s.amount) || !isValidDate(s.until) || !isPositive(s.previous)) {
      return 'season must be {amount>0, until: YYYY-MM-DD, previous>0}';
    }
  }
  for (const k of ['pausedOn', 'resumedOn', 'establishedOn'] as const) {
    if (p[k] !== undefined && !isValidDate(p[k])) return `${k} must be YYYY-MM-DD`;
  }
  if (p.resumedOn !== undefined && (p.pausedOn === undefined || (p.resumedOn as string) < (p.pausedOn as string))) {
    return 'resumedOn needs pausedOn and must not be before it';
  }
  if (p.loops !== undefined) {
    const e = validateHabitLoops(p.loops);
    if (e) return e;
  }
  if (p.minimum !== undefined) {
    if (!isPlanAmount(p.minimum)) return `minimum must be a number above 0 and at most ${MAX_PLAN_AMOUNT}`;
    const base = isRecord(p.season) && isPositive(p.season.previous) ? p.season.previous : (p.amount as number);
    if (p.minimum > base) return 'minimum must not be above the everyday amount';
  }
  if (p.startAmount !== undefined && !isPlanAmount(p.startAmount)) return `startAmount must be a number above 0 and at most ${MAX_PLAN_AMOUNT}`;
  if (p.restartedOn !== undefined && !isValidDate(p.restartedOn)) return 'restartedOn must be YYYY-MM-DD';
  if (p.unitMinutes !== undefined) {
    if (!isPositive(p.unitMinutes) || p.unitMinutes > MAX_UNIT_MINUTES) return `unitMinutes must be above 0 and at most ${MAX_UNIT_MINUTES}`;
    if (p.unit === 'minutes') return 'a minutes plan has no unitMinutes';
  }
  if (p.method !== undefined) {
    const e = validateHabitMethod(p.method);
    if (e) return e;
  }
  if (p.unit === 'slips') {
    if (p.amount !== 1) return 'a slips plan asks 1 a day';
    if (p.minimum !== undefined || p.season !== undefined || p.ceiling !== undefined) return 'a slips plan has no minimum, season or ceiling';
    if (!isRecord(p.method) || p.method.target === undefined) return 'a slips plan needs method.target';
  }
  if (p.slips !== undefined) {
    if (p.unit !== 'slips' || !isRecord(p.slips)) return 'slips must be an object on a slips plan';
    for (const [d, n] of Object.entries(p.slips)) {
      if (!isValidDate(d) || !isCount(n) || !(d in (p.log as object))) return 'slips entries must map a logged YYYY-MM-DD to a whole number 0–999';
    }
  }
  return null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function assertPlan(plan: Plan): void {
  const err = validatePlan(plan);
  if (err) throw new RangeError(`Invalid plan: ${err}`);
}

export interface NewPlan {
  id: string;
  deedSlug: string;
  title: string;
  unit: PlanUnit;
  amount: number;
  ceiling?: number;
  activeDaysPerWeek: number;
  slots: LocalTime[];
  slotAnchors?: (PrayerAnchor | null)[];
  createdOn: LocalDate;
  habitKey?: string;
  rule?: Rule;
  /** «القدر الأدنى» (round 6), optional: not above `amount`. */
  minimum?: number;
  unitMinutes?: number;
  /** «منهجية الزلّات»: a daily habit starts with its method (`newMethod`); required for a `slips` plan. */
  method?: HabitMethod;
}

/** A new plan with an empty log; `startAmount` = `amount` (round 6). Throws when a field is invalid. */
export function createPlan(input: NewPlan, now: IsoTime = nowIso()): Plan {
  // A device clock still at 1970 (an Android phone before the network) starts the habit on the earliest day allowed.
  const createdOn = isValidDate(input.createdOn) ? maxDate(input.createdOn, PLAN_EARLIEST_DAY) : input.createdOn;
  const plan: Plan = {
    ...input,
    createdOn,
    slots: [...input.slots],
    amountChangedOn: createdOn,
    log: {},
    startAmount: input.amount,
    updatedAt: now,
  };
  if (plan.minimum === undefined) delete plan.minimum;
  if (plan.ceiling === undefined) delete plan.ceiling;
  if (plan.habitKey === undefined) delete plan.habitKey;
  if (plan.rule === undefined) delete plan.rule;
  if (plan.unitMinutes === undefined) delete plan.unitMinutes;
  if (plan.method === undefined) delete plan.method;
  else plan.method = cloneHabitMethod(plan.method);
  if (input.slotAnchors === undefined || input.slotAnchors.every((a) => a === null)) delete plan.slotAnchors;
  else plan.slotAnchors = [...input.slotAnchors];
  assertPlan(plan);
  return plan;
}

/** The plan's everyday amount, ignoring a season. */
export function baseAmount(plan: Plan): number {
  return plan.season ? plan.season.previous : plan.amount;
}

/**
 * Ends a season whose `until` has passed: the amount returns to `previous`, with no penalty.
 * Does not change `updatedAt` (derived from the date; see the sync note at the top).
 */
export function normalize(plan: Plan, today: LocalDate): Plan {
  if (!isValidDate(today)) throw new RangeError('Invalid today');
  const copy: Plan = { ...plan };
  if (plan.season && today > plan.season.until) {
    copy.amount = plan.season.previous;
    delete copy.season;
  }
  return copy;
}

/** The catalog deed of fasting habits (الأيام البيض، الاثنين والخميس، عرفة، عاشوراء…). */
export const FASTING_DEED = 'siyam';

/** True for a fasting habit: its deed is {@link FASTING_DEED}. */
export function isFastingPlan(plan: Pick<Plan, 'deedSlug'>): boolean {
  return plan.deedSlug === FASTING_DEED;
}

/**
 * True when the plan asks for something on `date`: its own `rule`, else `fallback` (the catalog habit's default
 * rule), else every day. Reminders, the today list and the calendar file must all use this one answer, so a habit
 * never shows three different schedules. A fasting habit never asks on a day whose fast is forbidden (the Eids and the
 * days of Tashriq, `isForbiddenFastingDay`). A Hijri rule the runtime cannot evaluate (no Umm al-Qura) is not due: a
 * wrong date is worse than none; any other rule that cannot be evaluated counts as due.
 */
export function isPlanDueOn(plan: Plan, date: LocalDate, fallback?: Rule, opts?: RuleOptions): boolean {
  const rule = plan.rule ?? fallback;
  try {
    if (isFastingPlan(plan) && isForbiddenFastingDay(date, opts?.hijriOffset ?? 0)) return false;
    if (!rule) return true;
    return isDue(rule, date, opts);
  } catch {
    // A bad Hijri offset (checked when settings are read, so rare) must not break the whole list.
    return rule === undefined || !isHijriRule(rule);
  }
}

/** True when «يومي ثقيل» is on for `date`: an ebb covers its own day only and needs no undo the next day. */
export function isEbbOn(plan: Plan, date: LocalDate): boolean {
  return plan.ebb !== undefined && plan.ebb.since === date;
}

/**
 * The amount asked for on `date`. Ebb wins (a token amount), then an active season, else the base amount.
 * The log is never read: a missed day is never added to the next one.
 */
export function requiredOn(plan: Plan, date: LocalDate): number {
  if (!isValidDate(date)) throw new RangeError('Invalid date');
  const base = baseAmount(plan);
  if (isEbbOn(plan, date)) return minimumOf(plan);
  if (plan.season && date <= plan.season.until) return plan.season.amount;
  return base;
}

/**
 * Adds `amount` to what is logged for `date` (same-day make-up: any amount counts).
 * Does not change `updatedAt`: logs sync per (plan, date) with max-wins.
 */
export function logDone(plan: Plan, date: LocalDate, amount: number): Plan {
  if (!isValidDate(date)) throw new RangeError('Invalid date');
  if (!isPositive(amount)) throw new RangeError('amount must be a positive number');
  const next: Plan = { ...plan, log: { ...plan.log, [date]: (plan.log[date] ?? 0) + amount } };
  if (!plan.madeUp?.[date] || madeUpOn(next, date)) return next;
  // The act was done on its own day after all (a day reopened by a time zone, say): the return that stood for it goes.
  const { madeUp, ...rest } = next;
  const { [date]: _replaced, ...others } = madeUp ?? {};
  return Object.keys(others).length > 0 ? { ...rest, madeUp: others } : rest;
}

/**
 * What became of a day that passed without the act (owner, 2026-12-22). Without `by` the act itself was done on `on`:
 * the day counts as kept. With `by` (a catalog habit's key) another good deed was done on `on`: the day stays a slip,
 * and the deed is shown beside it as a return («عودة»).
 */
export interface MadeUp {
  on: LocalDate;
  by?: string;
}

const HABIT_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** The longest key of a catalog habit {@link MadeUp.by} may hold. */
const MAX_HABIT_KEY = 80;

/** True for a well-formed {@link MadeUp} of `date` (it is never before its day). */
export function isMadeUp(value: unknown, date: LocalDate): value is MadeUp {
  if (!isRecord(value) || !isValidDate(date) || !isValidDate(value.on) || value.on < date) return false;
  return value.by === undefined || (typeof value.by === 'string' && value.by.length <= MAX_HABIT_KEY && HABIT_KEY.test(value.by));
}

/** Whether a day holding `amount` can carry `madeUp`: an act done later has an amount, a return stands on a day without one. */
export function madeUpFits(madeUp: MadeUp, amount: number): boolean {
  return (madeUp.by === undefined) === amount > 0;
}

/** What `date` was made up with, or null (also when the day's amount was changed since and no longer goes with it). */
export function madeUpOn(plan: Pick<Plan, 'log' | 'madeUp'>, date: LocalDate): MadeUp | null {
  const entry = plan.madeUp?.[date];
  return entry && madeUpFits(entry, plan.log[date] ?? 0) ? entry : null;
}

/**
 * Sets what is logged for `date` to `amount` (0 clears the day): undo of «تمّ», a wrong amount fixed, or a day
 * logged late. Stamped with `now`, so the correction also wins over a larger amount another device still holds.
 * Does not change `updatedAt`. What the day was made up with goes with the old answer, unless `madeUp` gives a new one.
 */
export function correctLog(plan: Plan, date: LocalDate, amount: number, now: IsoTime = nowIso(), madeUp?: MadeUp): Plan {
  if (!isValidDate(date)) throw new RangeError('Invalid date');
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) throw new RangeError('amount must be 0 or more');
  if (!isIsoTime(now)) throw new RangeError('Invalid now');
  const { madeUp: held, ...rest } = plan;
  const { [date]: _replaced, ...others } = held ?? {};
  const next = madeUp ? { ...others, [date]: madeUp } : others;
  return {
    ...rest,
    log: { ...plan.log, [date]: amount },
    logCorrectedAt: { ...plan.logCorrectedAt, [date]: now },
    ...(Object.keys(next).length > 0 ? { madeUp: next } : {}),
  };
}

// ── «حقوق العباد» ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The habits of leaving a sin that wrongs people, by deed slug: the ones deed-schedules.yaml marks `haqq_ibad`
 * (practice-catalog.ts refuses a file that differs). Kept here so a plan says it by itself, offline and with old data.
 */
export const PEOPLE_RIGHT_DEEDS: readonly string[] = ['hifz-al-lisan', 'kaff-al-ghadab', 'adl', 'satr-muslim', 'husn-ishra'];

/**
 * True for a habit or a private program that concerns people's rights. Owner, 2026-12-22: these are never measured by a
 * number; the member gives back what he can, as the scholars say. So there is no target, no count, no rate, no streak
 * and no milestone for them, and no average holds them: every function that would give a number gives null. A day has
 * two states ({@link peopleRightDay}), and what follows a wrong is giving its owner his right (`make-up.ts`
 * `markRightGiven`), not another good deed. A number stored before this decision stays in the plan and is not read.
 */
export function isPeopleRight(item: Pick<Plan, 'unit' | 'deedSlug'> | Pick<SinProgram, 'category'>): boolean {
  if ('category' in item) return item.category === 'haqq_ibad';
  return item.unit === 'slips' && PEOPLE_RIGHT_DEEDS.includes(item.deedSlug);
}

/**
 * A day of a people's-rights habit: nothing happened (`clear`), it happened, or null when not entered. How many times is
 * never asked or read.
 */
export function peopleRightDay(plan: Pick<Plan, 'slips'>, date: LocalDate): 'clear' | 'happened' | null {
  const slips = plan.slips?.[date];
  if (slips === undefined) return null;
  return slips > 0 ? 'happened' : 'clear';
}

/**
 * True when the habit was performed on `date` (the milestone count of «منهجية الزلّات»): a `slips` plan on a day entered
 * with no slip at all (a day within a near target above 0 keeps the habit but is a step on the way); an act of worship on
 * a day of at least its «القدر الأدنى» (before the method's start, any amount: the old rule). Needs no store.
 */
export function isPerformedDay(plan: Plan, date: LocalDate): boolean {
  const amount = plan.log[date] ?? 0;
  if (amount <= 0) return false;
  if (plan.unit === 'slips') return (plan.slips?.[date] ?? 0) === 0;
  if (!plan.method || date < plan.method.from) return true;
  return amount >= minimumOf(plan);
}

/** The performed days from `from` to `to` (inclusive), paused days left out. */
export function performedDays(plan: Plan, from: LocalDate, to: LocalDate): number {
  let n = 0;
  for (const d of Object.keys(plan.log)) if (d >= from && d <= to && !isPausedOn(plan, d) && isPerformedDay(plan, d)) n++;
  return n;
}

/**
 * True when the day needs nothing more: a `slips` plan once the day's slips are entered (any number), any other plan
 * once the day's amount is logged. The «اليوم» rows and the reminders read it.
 */
export function isDayAnswered(plan: Plan, date: LocalDate, required: number = requiredOn(plan, date)): boolean {
  if (plan.unit === 'slips') return plan.slips?.[date] !== undefined;
  return (plan.log[date] ?? 0) >= required;
}

/** One day of a log: the amount, and the time it was last corrected (absent when it was only ever added to). */
export interface LogEntry {
  amount: number;
  correctedAt?: IsoTime;
  /** `slips` plans: the day's slips, which travel with the entry they were written with. */
  slips?: number;
  /** What the day was made up with, written with the entry. */
  madeUp?: MadeUp;
}

/**
 * Merges two copies of one day's log, the same on every replica and on the server: the later correction wins
 * (no correction counts as the oldest); at the same correction, the larger amount wins, so plain logging never
 * goes down. At the same correction a copy without `madeUp` comes from an app build that does not know it, so the other
 * copy's is kept while it still goes with the amount.
 */
export function mergeLogEntry(a: LogEntry | undefined, b: LogEntry): LogEntry {
  if (a === undefined) return b;
  const ta = isoMillis(a.correctedAt);
  const tb = isoMillis(b.correctedAt);
  if (ta !== tb) return ta > tb ? a : b;
  const [wins, other] = b.amount > a.amount ? [b, a] : [a, b];
  return !wins.madeUp && other.madeUp && madeUpFits(other.madeUp, wins.amount) ? { ...wins, madeUp: other.madeUp } : wins;
}

export interface PlanLog {
  log: Record<LocalDate, number>;
  logCorrectedAt?: Record<LocalDate, IsoTime>;
  slips?: Record<LocalDate, number>;
  madeUp?: Record<LocalDate, MadeUp>;
}

/** The entry of `date` in a log, or undefined when it holds none. */
export function logEntryOn(log: PlanLog, date: LocalDate): LogEntry | undefined {
  return date in log.log ? logEntry(log.log[date] as number, log.logCorrectedAt?.[date], log.slips?.[date], madeUpOn(log, date) ?? undefined) : undefined;
}

/** Day by day {@link mergeLogEntry} of two logs. `logCorrectedAt` is left out when no day was corrected. */
export function mergeLogs(a: PlanLog, b: PlanLog): PlanLog {
  const log: Record<LocalDate, number> = {};
  const corrected: Record<LocalDate, IsoTime> = {};
  const slips: Record<LocalDate, number> = {};
  const madeUp: Record<LocalDate, MadeUp> = {};
  const put = (date: LocalDate, entry: LogEntry) => {
    log[date] = entry.amount;
    if (entry.correctedAt !== undefined) corrected[date] = entry.correctedAt;
    else delete corrected[date];
    if (entry.slips !== undefined) slips[date] = entry.slips;
    else delete slips[date];
    if (entry.madeUp !== undefined) madeUp[date] = entry.madeUp;
    else delete madeUp[date];
  };
  for (const d of Object.keys(a.log)) put(d, logEntryOn(a, d) as LogEntry);
  for (const d of Object.keys(b.log)) put(d, mergeLogEntry(logEntryOn(a, d), logEntryOn(b, d) as LogEntry));
  const out: PlanLog = { log };
  if (Object.keys(corrected).length > 0) out.logCorrectedAt = corrected;
  if (Object.keys(slips).length > 0) out.slips = slips;
  if (Object.keys(madeUp).length > 0) out.madeUp = madeUp;
  return out;
}

/** A {@link LogEntry} without undefined keys. */
export function logEntry(amount: number, correctedAt: IsoTime | undefined, slips?: number, madeUp?: MadeUp): LogEntry {
  const entry: LogEntry = { amount };
  if (correctedAt !== undefined) entry.correctedAt = correctedAt;
  if (slips !== undefined) entry.slips = slips;
  if (madeUp !== undefined) entry.madeUp = madeUp;
  return entry;
}

/** What decides the days a plan asks for: the catalog habit's default rule (when the plan has none) and the Hijri offset. */
export interface PlanDueOptions {
  fallback?: Rule;
  hijriOffset?: number;
}

/**
 * The active days the plan aims for between `from` and `to` (inclusive), its archived days left out. A plan with a rule
 * that is not daily (its own, else `opts.fallback`) aims for the days the rule asks ({@link isPlanDueOn}); a daily plan
 * for `activeDaysPerWeek` of every seven days, prorated (may be fractional).
 */
export function targetDaysIn(plan: Plan, from: LocalDate, to: LocalDate, opts: PlanDueOptions = {}): number {
  const days = diffDays(from, to) + 1;
  if (days <= 0) return 0;
  const rule = plan.rule ?? opts.fallback;
  let open = 0;
  let due = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (isPausedOn(plan, d)) continue;
    open++;
    if (rule && rule.kind !== 'daily' && isPlanDueOn(plan, d, opts.fallback, { hijriOffset: opts.hijriOffset ?? 0 })) due++;
  }
  return rule && rule.kind !== 'daily' ? due : (plan.activeDaysPerWeek * open) / 7;
}

/**
 * Share of target days with anything logged, capped at 1. The window is clipped to start no earlier than
 * `createdOn`. An empty window (nothing was asked) counts as 1. `alsoDone`: days that count as done without a log
 * (the heavy days of «نسبة الالتزام», `commitment.ts`), each once, only on a day the plan asks for (`isPlanDueOn`)
 * and never on a day it was paused.
 */
export function adherence(plan: Plan, from: LocalDate, to: LocalDate, alsoDone: readonly LocalDate[] = [], opts: PlanDueOptions = {}): number {
  const start = maxDate(from, plan.createdOn);
  const target = targetDaysIn(plan, start, to, opts);
  if (target <= 0) return 1;
  const lo = toDayNumber(start);
  const hi = toDayNumber(to);
  const inWindow = (d: string) => isValidDate(d) && toDayNumber(d) >= lo && toDayNumber(d) <= hi;
  let done = 0;
  for (const [d, v] of Object.entries(plan.log)) if (v > 0 && inWindow(d)) done++;
  for (const d of new Set(alsoDone)) {
    if (inWindow(d) && !((plan.log[d] ?? 0) > 0) && !isPausedOn(plan, d) && isPlanDueOn(plan, d, opts.fallback, { hijriOffset: opts.hijriOffset ?? 0 })) done++;
  }
  return Math.min(1, done / target);
}

export type AdherenceBand = 'excellent' | 'good' | 'gentle';

/** Words for the user. There is deliberately no failure band. */
export function adherenceBand(ratio: number, planAgeDays: number): AdherenceBand {
  const { excellentShare, goodShare, earlyGoodShare, earlyDays } = methodConfig();
  if (ratio >= excellentShare) return 'excellent';
  if (ratio >= goodShare) return 'good';
  if (planAgeDays < earlyDays && ratio >= earlyGoodShare) return 'good';
  return 'gentle';
}

/**
 * True only when the amount has been held for `holdDays`, adherence over the last `holdDays` full
 * days (today excluded, it is still in progress) is ≥ 75%, no ebb today and no season, and the plan is below its
 * ceiling and the top of the ladder.
 */
export function canIncrease(plan: Plan, today: LocalDate): boolean {
  if (!isValidDate(today)) throw new RangeError('Invalid today');
  if (plan.unit === 'slips' || isEbbOn(plan, today) || plan.season) return false;
  if (plan.method) {
    // «منهجية الزلّات»: a small step up once the first milestone's days are performed at this amount; the count stays.
    if (plan.ceiling !== undefined && plan.amount >= plan.ceiling) return false;
    if (nextStep(plan.amount) === null) return false;
    const since = maxDate(plan.method.runFrom, plan.amountChangedOn);
    return performedDays(plan, since, addDays(today, -1)) >= firstMilestone();
  }
  const { holdDays, increaseShare } = methodConfig();
  if (diffDays(plan.amountChangedOn, today) < holdDays) return false;
  if (plan.ceiling !== undefined && plan.amount >= plan.ceiling) return false;
  if (nextStep(plan.amount) === null) return false;
  return adherence(plan, addDays(today, -holdDays), addDays(today, -1)) >= increaseShare;
}

/** One ladder step up (capped at the ceiling). Throws when {@link canIncrease} is false. */
export function increase(plan: Plan, today: LocalDate, now: IsoTime = nowIso()): Plan {
  if (!canIncrease(plan, today)) throw new Error('Increase not allowed yet');
  const next = nextStep(plan.amount) as number;
  const amount = plan.ceiling !== undefined ? Math.min(next, plan.ceiling) : next;
  return { ...plan, amount, amountChangedOn: today, updatedAt: now };
}

/**
 * Lowers the everyday amount (e.g. to {@link relapseSuggestion}). Always allowed; restarts the hold period.
 * Throws when `amount` is not lower than the current base amount (use {@link increase} to go up).
 */
export function decreaseTo(plan: Plan, amount: number, today: LocalDate, now: IsoTime = nowIso()): Plan {
  if (!isValidDate(today)) throw new RangeError('Invalid today');
  if (!isPositive(amount) || amount >= baseAmount(plan)) throw new RangeError('amount must be positive and lower than the current amount');
  if (plan.minimum !== undefined && amount < plan.minimum) throw new RangeError('amount must not be below the plan minimum');
  if (plan.season) return { ...plan, season: { ...plan.season, previous: amount }, amountChangedOn: today, updatedAt: now };
  return { ...plan, amount, amountChangedOn: today, updatedAt: now };
}

export type PlanStatus = 'ok' | 'relapse';

/** How far back {@link status} looks for asked days (about ten years). */
const STATUS_HORIZON_DAYS = 3650;

export interface PlanStatusOptions extends PlanDueOptions {
  /** True for an excused day (sick, travelling…): it is not one of the asked days. */
  isExcused?: (date: LocalDate) => boolean;
}

/**
 * 'relapse' when the plan is older than `relapseDays` days and nothing was logged over its last
 * `relapseDays` asked days (today included): days it asks ({@link isPlanDueOn}), counted from its progress start
 * and its last return from the archive, archived and excused days left out. Always 'ok' while archived, for a young or
 * just restored habit, and for a habit of one day a week in its first weeks.
 */
export function status(plan: Plan, today: LocalDate, opts: PlanStatusOptions = {}): PlanStatus {
  if (isPaused(plan)) return 'ok';
  const start = plan.resumedOn !== undefined ? maxDate(progressStart(plan), plan.resumedOn) : progressStart(plan);
  const { relapseDays } = methodConfig();
  if (diffDays(start, today) <= relapseDays) return 'ok';
  let asked = 0;
  for (let d = today; d >= start && asked < relapseDays && diffDays(d, today) < STATUS_HORIZON_DAYS; d = addDays(d, -1)) {
    if ((plan.log[d] ?? 0) > 0) return 'ok';
    if (!isPausedOn(plan, d) && !opts.isExcused?.(d) && isPlanDueOn(plan, d, opts.fallback, { hijriOffset: opts.hijriOffset ?? 0 })) asked++;
  }
  return asked < relapseDays ? 'ok' : 'relapse';
}

export function startEbb(plan: Plan, since: LocalDate, now: IsoTime = nowIso()): Plan {
  if (!isValidDate(since)) throw new RangeError('Invalid since');
  return { ...plan, ebb: { since }, updatedAt: now };
}

export function endEbb(plan: Plan, now: IsoTime = nowIso()): Plan {
  const copy: Plan = { ...plan, updatedAt: now };
  delete copy.ebb;
  return copy;
}

/**
 * Starts (or replaces) a season. `amount` becomes the plan amount until `until`; {@link normalize} restores the
 * everyday amount the day after. The hold clock (`amountChangedOn`) is not touched: a season is no penalty.
 */
export function startSeason(plan: Plan, amount: number, until: LocalDate, now: IsoTime = nowIso()): Plan {
  if (!isPositive(amount)) throw new RangeError('season amount must be a positive number');
  if (!isValidDate(until)) throw new RangeError('Invalid until');
  const next: Plan = { ...plan, amount, season: { amount, until, previous: baseAmount(plan) }, updatedAt: now };
  if (plan.method) {
    // Kept on the method so the season's days are still judged by it after it ends (`normalize` drops `season`).
    const from = now.slice(0, 10);
    const seasons = (plan.method.seasons ?? []).filter((x) => x.from !== from);
    next.method = { ...plan.method, seasons: [...seasons, { from, until, amount }].slice(-MAX_METHOD_SEASONS) };
  }
  return next;
}

/**
 * The minutes `amount` units take: the amount itself for a `minutes` plan, else `unitMinutes` × amount, rounded; a
 * habit that takes some time takes at least one minute (owner round 8: no habit with a time shows «0 دقيقة»).
 */
export function estimatedMinutes(unit: PlanUnit, unitMinutes: number | undefined, amount: number): number {
  const minutes = unit === 'minutes' ? amount : (unitMinutes ?? 0) * amount;
  return minutes > 0 ? Math.max(1, Math.round(minutes)) : 0;
}

/**
 * True when «أضف» asks «وقتها المتوقع»: the catalog holds a time estimate for the habit. A minutes habit is its own time
 * (its amount), and a habit without an estimate takes no time of its own, so neither shows the field (owner round 8,
 * W4 and W8).
 */
export function hasOwnTime(habit: { unit: PlanUnit; unitSeconds?: number }): boolean {
  return habit.unit !== 'minutes' && habit.unitSeconds !== undefined && habit.unitSeconds > 0;
}

/**
 * How a catalog item is managed (owner 2026-12-22, catalog review): the one field the screens and the reminders read
 * instead of guessing from the unit.
 * - `timed`: a daily act with a time of its own (after a prayer, or an hour inside its window).
 * - `counted`: a daily act counted with no time (الابتسامة، الصلاة على النبي ﷺ): no hour and no prayer, counted in the evening.
 * - `heart`: a deed of the heart or the tongue (كظم الغيظ، الصدق): the acts it shows are counted in the evening, not its
 *   thoughts; no hour and no prayer.
 * - `periodic`: not daily (`kind: periodic`): its own rhythm and its date's reminder.
 * - `chapter`: a whole chapter of good (محبة الله ورسوله، اتباع السنة), not a habit: its page keeps its texts and points to
 *   habits under it ({@link CatalogTrackInfo.see}); never offered to add.
 */
export type HabitTrack = 'timed' | 'counted' | 'heart' | 'periodic' | 'chapter';
export const HABIT_TRACKS: readonly HabitTrack[] = ['timed', 'counted', 'heart', 'periodic', 'chapter'];

/** The catalog fields the track rules read. `see`: the habits a chapter points to. `beforePrayer`: reminded before it. */
export interface CatalogTrackInfo {
  track?: HabitTrack;
  see?: readonly string[];
  beforePrayer?: true;
}

/**
 * A habit with no time at all: «بلا وقت», its own state, never «every prayer time suits it». «أضف» and the edit screens
 * ask no time for it, and it is reminded in the evening only ({@link notificationPlan}). A catalog without `track`
 * (served before 2026-12-22) falls back to the old reading: not counted in minutes and with no time of its own.
 */
export function isTimeless(habit: { unit: PlanUnit; unitSeconds?: number } & CatalogTrackInfo): boolean {
  if (habit.track !== undefined) return habit.track === 'counted' || habit.track === 'heart';
  return habit.unit !== 'minutes' && !hasOwnTime(habit);
}

/** A habit «أضف عادة» and «أضف إلى خطتك» may offer: anything but a chapter of good. */
export function isOfferedHabit(habit: CatalogTrackInfo): boolean {
  return habit.track !== 'chapter';
}

/** A catalog habit's estimate (whole seconds a unit, `unitSeconds`) as minutes a unit. */
export function catalogUnitMinutes(unitSeconds: number | undefined): number | undefined {
  return unitSeconds === undefined ? undefined : unitSeconds / 60;
}

/**
 * The new plan's {@link Plan.unitMinutes} from «أضف»: the catalog's estimate while `minutes` is null (left as offered),
 * else the member's minutes for the `amount` units it starts with. None for a minutes plan, or for 0 minutes.
 */
export function chosenUnitMinutes(unit: PlanUnit, unitSeconds: number | undefined, minutes: number | null, amount: number): number | undefined {
  if (unit === 'minutes') return undefined;
  if (minutes === null) return catalogUnitMinutes(unitSeconds);
  return minutes > 0 && amount > 0 ? minutes / amount : undefined;
}

/**
 * About how many minutes the habits ask for on `date` (owner 2026-12-21: every habit, not only those in minutes).
 * A paused plan, or one whose rule (its own, else `ruleOf`'s: the catalog habit's default) does not fall on `date`,
 * asks for nothing.
 */
export function dailyLoad(plans: readonly Plan[], date: LocalDate, ruleOf?: (plan: Plan) => Rule | undefined): number {
  let total = 0;
  for (const p of plans) {
    if (isPausedOn(p, date) || !isPlanDueOn(p, date, ruleOf?.(p))) continue;
    total += p.unit === 'minutes' ? requiredOn(p, date) : (p.unitMinutes ?? 0) * requiredOn(p, date);
  }
  return Math.round(total);
}

/** The heaviest {@link dailyLoad} of the 7 days from `from`, so a habit of some weekdays is not missed. */
export function weekPeakLoad(plans: readonly Plan[], from: LocalDate, ruleOf?: (plan: Plan) => Rule | undefined): number {
  let peak = 0;
  for (let i = 0; i < 7; i++) peak = Math.max(peak, dailyLoad(plans, addDays(from, i), ruleOf));
  return peak;
}


// ── Pause, graduation, reminders (redesign §3) ───────────────────────────────────────────────────────────────

/** True while the plan is paused (paused and not resumed since). */
export function isPaused(plan: Plan): boolean {
  return plan.pausedOn !== undefined && plan.resumedOn === undefined;
}

/** True when `date` falls in the plan's last pause: on or after `pausedOn` and before `resumedOn` (if any). */
export function isPausedOn(plan: Plan, date: LocalDate): boolean {
  if (plan.pausedOn === undefined || date < plan.pausedOn) return false;
  return plan.resumedOn === undefined || date < plan.resumedOn;
}

/** «أوقِف مؤقتًا» from `today` on. The log stays. A paused plan is not asked, not reminded, not in limits or streak. */
export function pausePlan(plan: Plan, today: LocalDate, now: IsoTime = nowIso()): Plan {
  if (!isValidDate(today)) throw new RangeError('Invalid today');
  const copy: Plan = { ...plan, pausedOn: today, updatedAt: now };
  delete copy.resumedOn;
  return copy;
}

/** «استأنف»: asked again from `today`. The paused days stay out of the streak. No-op data when not paused. */
export function resumePlan(plan: Plan, today: LocalDate, now: IsoTime = nowIso()): Plan {
  if (!isValidDate(today)) throw new RangeError('Invalid today');
  if (!isPaused(plan)) return plan;
  return { ...plan, resumedOn: maxDate(today, plan.pausedOn as LocalDate), updatedAt: now };
}

export function isEstablished(plan: Plan): boolean {
  return plan.establishedOn !== undefined;
}

/**
 * True when a sapling may be offered «رسخت هذه العادة»: not established, not paused, at least
 * `graduationDays` old and adherence over the last `graduationWindowDays` full days (today
 * excluded) ≥ `graduationShare`. Only an offer: {@link establishPlan} is the user's choice.
 */
export function graduationReady(plan: Plan, today: LocalDate): boolean {
  if (!isValidDate(today)) throw new RangeError('Invalid today');
  if (isEstablished(plan) || isPaused(plan) || isPeopleRight(plan)) return false;
  // «منهجية الزلّات» (round 9, م7): a method habit is offered «رسخت» from its milestones only, past the last one.
  if (plan.method) return performedDays(plan, plan.method.runFrom, today) >= lastMilestone();
  const { graduationDays, graduationShare, graduationWindowDays } = methodConfig();
  if (diffDays(progressStart(plan), today) < graduationDays) return false;
  return adherence(plan, addDays(today, -graduationWindowDays), addDays(today, -1)) >= graduationShare;
}

/** Moves a habit to «عادات راسخة» on `today`. */
export function establishPlan(plan: Plan, today: LocalDate, now: IsoTime = nowIso()): Plan {
  if (!isValidDate(today)) throw new RangeError('Invalid today');
  return { ...plan, establishedOn: today, updatedAt: now };
}

/** Back to the saplings (undo of {@link establishPlan}). */
export function unestablishPlan(plan: Plan, now: IsoTime = nowIso()): Plan {
  const copy: Plan = { ...plan, updatedAt: now };
  delete copy.establishedOn;
  return copy;
}

/**
 * The plan's slot times on a day with these prayer times: an anchored slot resolves from them (or from the default
 * prayer times when they are unknown), a fixed slot stays. Same order as `slots`.
 */
export function planSlotTimes(plan: Plan, prayer?: PrayerTimes): LocalTime[] {
  return plan.slots.map((time, i) => {
    const anchor = plan.slotAnchors?.[i];
    return anchor ? resolveAnchor(anchor, prayer) : time;
  });
}

/** Slots from a picker: an anchor stores its default time (the fallback older clients read), a time stays. */
export function slotsFromChoices(choices: readonly (PrayerAnchor | LocalTime)[]): { slots: LocalTime[]; slotAnchors?: (PrayerAnchor | null)[] } {
  const slots = choices.map((c) => (isPrayerAnchor(c) ? DEFAULT_ANCHOR_TIMES[c] : c));
  const anchors = choices.map((c) => (isPrayerAnchor(c) ? c : null));
  return anchors.some((a) => a !== null) ? { slots, slotAnchors: anchors } : { slots };
}

/**
 * Unique choices ordered by the time they ring by default (an anchor by its default time), as slots and anchors. For a
 * deed whose window crosses midnight (witr, the night prayer: isha → fajr), the hours after midnight come after the
 * evening ones (round 9, ت-1: 22:00, 23:00, then 03:00).
 */
export function orderedSlots(
  choices: readonly (PrayerAnchor | LocalTime)[],
  window?: DeedWindow,
): { slots: LocalTime[]; slotAnchors?: (PrayerAnchor | null)[] } {
  const bounds = window ? windowBounds(window) : null;
  const overnight = bounds !== null && bounds.from > bounds.to;
  const at = (c: string) => {
    const time = isPrayerAnchor(c) ? DEFAULT_ANCHOR_TIMES[c] : c;
    return overnight && time <= (bounds as { to: LocalTime }).to ? `~${time}` : time;
  };
  const unique = [...new Set(choices)].sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0));
  return slotsFromChoices(unique);
}

/** The picker choices of a plan: its anchors where set, else its times. */
export function slotChoices(plan: Pick<Plan, 'slots' | 'slotAnchors'>): (PrayerAnchor | LocalTime)[] {
  return plan.slots.map((t, i) => plan.slotAnchors?.[i] ?? t);
}

/**
 * The reminder times of a plan, shared by the web push planner, the app and the extension: none while paused, the
 * first slot only once established («راسخة»: lighter reminders), else every slot (sorted, unique).
 */
export function reminderSlots(plan: Plan, prayer?: PrayerTimes): LocalTime[] {
  if (isPaused(plan)) return [];
  const slots = [...new Set(planSlotTimes(plan, prayer))].sort();
  return isEstablished(plan) ? slots.slice(0, 1) : slots;
}

/**
 * The smallest amount that keeps the day («ولو بالقليل»): the heavy-day amount. The member's «القدر الأدنى»
 * ({@link Plan.minimum}, round 6) when set, else {@link EBB_AMOUNT}; never above the everyday amount.
 */
export function minimumOf(plan: Plan): number {
  return Math.min(baseAmount(plan), plan.minimum ?? EBB_AMOUNT);
}

/**
 * «القدر الأدنى» (round 6): sets (or clears, with `null`) the member's minimum. Throws when it is not positive or is
 * above the everyday amount.
 */
export function setMinimum(plan: Plan, minimum: number | null, now: IsoTime = nowIso()): Plan {
  const copy: Plan = { ...plan, updatedAt: now };
  if (minimum === null) delete copy.minimum;
  else copy.minimum = minimum;
  assertPlan(copy);
  return copy;
}

/** The lowest amount the plan may be lowered to ({@link decreaseTo}): its «القدر الأدنى», else the ladder's first step. */
export function lowestAmount(plan: Plan): number {
  return plan.minimum ?? (LADDER[0] as number);
}

/** {@link relapseSuggestion} that never goes under the plan's «القدر الأدنى». */
export function relapseSuggestionFor(plan: Plan): number {
  return Math.max(relapseSuggestion(baseAmount(plan)), plan.minimum ?? 0);
}

/** The amount a restart goes back to: `startAmount`, else the minimum, else the current amount (round 6). */
export function startAmountOf(plan: Plan): number {
  const base = baseAmount(plan);
  return Math.min(base, plan.startAmount ?? plan.minimum ?? base);
}

/** The day the habit's progress counts from: `createdOn`, or the later `restartedOn` (round 6). */
export function progressStart(plan: Pick<Plan, 'createdOn' | 'restartedOn'>): LocalDate {
  return plan.restartedOn !== undefined && plan.restartedOn > plan.createdOn ? plan.restartedOn : plan.createdOn;
}

/**
 * Starts the habit's progress again on `today` (round 6, a restore after more than `archiveResetDays` days
 * archived): the amount goes back to {@link startAmountOf} (a season and «راسخة» end), the hold restarts, and
 * `restartedOn = today`. The log is kept. Does not resume a paused plan (see `archive.ts` `restorePlan`).
 */
export function restartProgress(plan: Plan, today: LocalDate, now: IsoTime = nowIso()): Plan {
  if (!isValidDate(today)) throw new RangeError('Invalid today');
  const copy: Plan = { ...plan, amount: startAmountOf(plan), amountChangedOn: today, restartedOn: today, updatedAt: now };
  delete copy.season;
  delete copy.ebb;
  delete copy.establishedOn;
  if (copy.minimum !== undefined && copy.minimum > copy.amount) copy.minimum = copy.amount;
  assertPlan(copy);
  return copy;
}

/**
 * «تعديل العادة» (round 7, C3/C5): a lower everyday amount and «القدر الأدنى» saved together, in the order the rules
 * accept — the minimum first, never above the new amount (so lowering the amount under the old minimum lowers it too
 * instead of failing), then the amount ({@link decreaseTo}). `minimum` undefined keeps the plan's own (clamped to the
 * amount); a value equal to the current {@link minimumOf} changes nothing. An amount above the current one throws
 * (going up is {@link increase}).
 */
export function setAmountAndMinimum(plan: Plan, amount: number, minimum: number | undefined, today: LocalDate, now: IsoTime = nowIso()): Plan {
  if (amount > baseAmount(plan)) throw new RangeError('Increase through the step rule');
  const wanted = minimum ?? plan.minimum;
  const floor = wanted === undefined ? undefined : Math.min(wanted, amount);
  let next = floor !== undefined && floor !== minimumOf(plan) ? setMinimum(plan, floor, now) : plan;
  if (amount < baseAmount(next)) next = decreaseTo(next, amount, today, now);
  return next;
}

/**
 * The ONE rule for the inline counter «2 / 4 +» of the «اليوم» rows (web and app): only a habit counted in plain units
 * (`count`) that asks more than one unit today, and not once it is complete. A minutes habit is ticked whole; a `times`
 * habit is one deed. A prayer habit counted in rak'ahs (`rakah`) shows its amount in rak'ahs («4 ركعات») while its unit is
 * a pair, so a «0 / 2» beside it would disagree with the line above: it has no counter.
 */
export function showsInlineCounter(plan: { unit: PlanUnit }, required: number, complete: boolean, rakah?: RakahCount): boolean {
  return plan.unit === 'count' && required > 1 && !complete && rakah === undefined;
}
