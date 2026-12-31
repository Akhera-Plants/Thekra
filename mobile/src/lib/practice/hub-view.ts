/**
 * Pure models of «عاداتي» (owner round 6, docs/plan/2026-11-09-owner-round-6.md §2–§6; owner 2026-12-11): the six tabs
 * and their `?tab=` param (the round-6 keys and older links keep working), the groups of «اليوم» (الفرائض · عادات اليوم · الأعمال الدورية) and the
 * parts of the day of the habits (الصباح / النهار / المساء), the week strip's marks, the inline counter, the habit
 * list's milestone lines, the archive lines, the «حال يومي» line, the week a day's weekly review covers, and the path
 * «تعلّم من الخطأ» reads in «سجلّي». Every rule comes from practice-core; this file only chooses words and order, so a
 * test can hold each choice. No React here.
 */

import {
  addDays,
  countsAsNotDone,
  DEFAULT_PRAYER_TIMES,
  dayLogState,
  diffDays,
  QADA_KEYS,
  QADA_OWED_MAX,
  reflectionsOfPlan,
  resolveAnchor,
  showsInlineCounter,
  weekday,
  type ArchiveNote,
  type DayLogState,
  type DayStateView,
  type LocalDate,
  type LocalTime,
  type Milestone,
  type Plan,
  type PlanDayOptions,
  type PlanUnit,
  type PrayerAnchor,
  type PrayerTimes,
  type QadaKey,
  type RakahCount,
  type Store,
  type WeekDayStatus,
} from '@thekra/practice-core';

// ── The tabs of «عاداتي» ────────────────────────────────────────────────────────────────────────────────────────

/**
 * The round-6 tab keys: the `?tab=` values the shared nav map links to (`/habits?tab=today` …, practice-core
 * `NAV_FEATURES`; tested), and the ones notifications, widgets and older builds open. Each lands on one of
 * {@link LAYOUT_HABITS_TABS} (`parseLayoutHabitsTab`).
 */
export const HABITS_TABS = ['today', 'habits', 'periodic', 'review', 'record'] as const;
export type HabitsTab = (typeof HABITS_TABS)[number];

/** The nav map's feature key of each tab (practice-core `NAV_FEATURES`). */
export const HABITS_TAB_FEATURE: Readonly<Record<HabitsTab, string>> = {
  today: 'today',
  habits: 'my-habits',
  periodic: 'periodic',
  review: 'review',
  record: 'record',
};

/**
 * Old `?tab=` values from earlier builds, notifications and links: «ورد اليوم» is «اليوم» now; the people page and the
 * kinship page are inside «الأعمال الدورية».
 */
const TAB_ALIASES: Readonly<Record<string, HabitsTab>> = {
  wird: 'today',
  people: 'periodic',
  kinship: 'periodic',
  plan: 'habits',
};

/** The round-6 key a link asks for; anything unknown (or none) is `today`. */
export function parseHabitsTab(raw: unknown): HabitsTab {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return 'today';
  if ((HABITS_TABS as readonly string[]).includes(value)) return value as HabitsTab;
  return TAB_ALIASES[value] ?? 'today';
}

/**
 * The tabs of «عاداتي» (owner 2026-12-11): «الكل · عاداتي · فرائضي · توباتي · الأعمال الدورية · السجل». «الكل» (`all`)
 * is the day's overview (round 6's «اليوم»); the key `prayers` is «فرائضي».
 */
export const LAYOUT_HABITS_TABS = ['all', 'habits', 'prayers', 'tawba', 'periodic', 'record'] as const;
export type LayoutHabitsTab = (typeof LAYOUT_HABITS_TABS)[number];

/** The round-6 keys (and their old aliases) on the closest tab; «محاسبة النفس» opens inside «السجل». */
const LAYOUT_TAB_OF: Readonly<Record<HabitsTab, LayoutHabitsTab>> = {
  today: 'all',
  habits: 'habits',
  periodic: 'periodic',
  review: 'record',
  record: 'record',
};

/**
 * The tab a link asks for: its own keys, or the round-6 keys mapped (`today` and the old `wird` open «الكل»; `people`
 * and `kinship` open «الأعمال الدورية»; `review` opens «السجل», which then shows «محاسبة النفس»); none (or unknown) opens
 * «الكل».
 */
export function parseLayoutHabitsTab(raw: unknown): LayoutHabitsTab {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return 'all';
  if ((LAYOUT_HABITS_TABS as readonly string[]).includes(value)) return value as LayoutHabitsTab;
  const known = (HABITS_TABS as readonly string[]).includes(value) || Object.prototype.hasOwnProperty.call(TAB_ALIASES, value);
  return known ? LAYOUT_TAB_OF[parseHabitsTab(value)] : 'all';
}

// ── «اليوم»: groups and bands ──────────────────────────────────────────────────────────────────────────────────

/** The groups of «الكل», in order: one after the other on a phone, side by side when wide (round 9 د21). */
export const TODAY_GROUPS = ['fard', 'habits', 'periodic'] as const;
export type TodayGroup = (typeof TODAY_GROUPS)[number];
/** From this window width the three groups show side by side (tablets, the web build on a wide screen). */
export const SIDE_BY_SIDE_WIDTH = 900;

export type DayBand = 'start' | 'during' | 'end';
export const DAY_BANDS: readonly DayBand[] = ['start', 'during', 'end'];

/** Habits tied to the evening prayers or to sleep: always «المساء», even in winter when maghrib falls before 18:00. */
const EVENING_ANCHORS: ReadonlySet<PrayerAnchor> = new Set(['after-maghrib', 'after-isha', 'before-sleep']);

/**
 * The part of the day a habit sits in, one rule for «الكل» and «عاداتي» (owner 2026-12-10; round 9 ت-1): its first
 * slot, a prayer anchor resolved with the day's prayer times (practice-core `resolveAnchor`). Before 12:00 «الصباح»
 * (`start`), before 18:00 «النهار» (`during`), then «المساء» (`end`). A habit tied to maghrib, isha or sleep is always
 * «المساء», and so is a time between midnight and fajr: it belongs to the night before (الوتر, قيام الليل), not to the
 * morning. A habit without a slot is «النهار».
 */
export function dayPartOf(plan: Pick<Plan, 'slots' | 'slotAnchors'>, prayer?: PrayerTimes): DayBand {
  const anchor = plan.slotAnchors?.[0];
  if (anchor && EVENING_ANCHORS.has(anchor)) return 'end';
  const first = anchor ? resolveAnchor(anchor, prayer) : plan.slots[0];
  if (first === undefined) return 'during';
  if (!anchor && first < (prayer ?? DEFAULT_PRAYER_TIMES).fajr) return 'end';
  if (first < '12:00') return 'start';
  return first < '18:00' ? 'during' : 'end';
}

/**
 * «حصيلتي»: a habit's month and all-time amounts, or only «منذ البداية» when they are the same number (a habit begun
 * this month; «هذا الشهر: 12 · منذ البداية: 12» repeats it; round 9 ت-21).
 */
export function tallyParts(month: number, total: number): { key: 'practice.tally.month' | 'practice.tally.total'; amount: number }[] {
  const all = { key: 'practice.tally.total' as const, amount: total };
  return month === total ? [all] : [{ key: 'practice.tally.month', amount: month }, all];
}

/** Splits items into the three bands (each keeps its order); empty bands are left out. */
export function byBand<T>(items: readonly T[], bandOfItem: (item: T) => DayBand): { band: DayBand; items: T[] }[] {
  return DAY_BANDS.map((band) => ({ band, items: items.filter((i) => bandOfItem(i) === band) })).filter((g) => g.items.length > 0);
}

/**
 * The inline counter «2 / 4» and «+»: the same rule as the web (practice-core `showsInlineCounter`): a `count` habit asked
 * for more than one unit, not once complete, and not a prayer counted in rak'ahs.
 */
export function hasCounter(unit: PlanUnit, required: number, complete = false, rakah?: RakahCount): boolean {
  return showsInlineCounter({ unit }, required, complete, rakah);
}

// ── The week strip ─────────────────────────────────────────────────────────────────────────────────────────────

/** What a day of the strip shows under its number: a filled dot, a ring, the calm words «لم تتم», «عذر», or nothing. */
export type StripMark = 'done' | 'partial' | 'notDone' | 'excused' | 'none';

export function stripMark(status: WeekDayStatus): StripMark {
  switch (status) {
    case 'done':
      return 'done';
    case 'partial':
      return 'partial';
    case 'notDone':
      return 'notDone';
    case 'excused':
      return 'excused';
    default:
      return 'none';
  }
}

/** Today and past days open their details (like the web); future days are plain, non-interactive text. */
export function stripDayOpens(date: LocalDate, today: LocalDate): boolean {
  return date <= today;
}

/** How many weeks back the strip may go (about two months: older days are in «سجلّي»). */
export const STRIP_WEEKS_BACK = 8;

// ── Weekly reviews ─────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The weekly review that covers `date`: the first review day on or after it (a review closes the seven days ending on
 * its day, practice-core `WeeklyReview.weekOf`).
 */
export function reviewWeekOf(date: LocalDate, reviewDay: number): LocalDate {
  return addDays(date, (reviewDay - weekday(date) + 7) % 7);
}

// ── «حال يومي» ─────────────────────────────────────────────────────────────────────────────────────────────────

/** The hadith shown with an excuse, by Quote id: the general one, and the one of a legal bar. */
export const EXCUSE_HADITH = {
  general: '6780de76-d2ee-453e-bb59-6a5c1aec1cf9',
  shari: '9566d563-21d6-4939-bead-6824dcb9b37d',
} as const;
/** Always read together, whatever the excuse: a request for one of them alone would tell the server the reason. */
export const EXCUSE_HADITH_IDS: readonly string[] = Object.values(EXCUSE_HADITH);

/** The name of a day's state. An excused day whose reason is not known here, and a legal bar outside «فرائضي», are «يوم عذر» only. */
export function dayStateNameKey(view: DayStateView): string {
  const isReasonHidden = view.state === 'shari' || (view.legacy && view.excused);
  return `habitsHub.dayState.states.${isReasonHidden ? 'excused' : view.state}`;
}

/** The gentle line under the day's title on a hard day (the habits; «تخفّف» has its own line), or null. */
export function dayStateLineKey(view: DayStateView): string | null {
  if (view.state === 'normal') return null;
  // A legal bar asks nothing of what it bars: no «القدر الأدنى» line on it.
  return view.state === 'shari' ? 'habitsHub.dayState.forgiveShari' : 'habitsHub.dayState.forgive';
}

/**
 * The firm and kind line for a running «تخفّف» program on a hard day (never «سامح نفسك» about a sin; generic, it names
 * no sin), as on the website, or null.
 */
export function dayStateLightenKey(view: DayStateView, hasProgram: boolean): string | null {
  return view.state === 'normal' || !hasProgram ? null : 'habitsHub.dayState.lighten';
}

// ── «العادات» ──────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The milestone lines under a habit (keys from practice-core `habitMilestones`), newest last. «شارك تطورك مع الصحبة» is
 * not offered while «صحبة» is not shown (owner 2026-12-11).
 */
export function milestoneLines(milestones: readonly Milestone[]): string[] {
  return milestones.map((m) => (m.key === 'habit-made' ? 'habitsHub.habits.milestoneMade' : 'habitsHub.habits.milestoneHardest'));
}

/** The archive line of an archived habit: whether a restore keeps its progress, and until when. */
export function archiveLine(note: ArchiveNote): { key: string; params: Record<string, string | number> } {
  if (note.resetsIfRestoredToday) return { key: 'habitsHub.archive.willReset', params: { days: note.daysArchived } };
  return { key: 'habitsHub.archive.keeps', params: { date: note.keepsProgressUntil } };
}

/** The toast after a restore (practice-core `restorePlan` says whether the progress started again). */
export function restoreToastKey(reset: boolean): string {
  return reset ? 'habitsHub.archive.restoredReset' : 'habitsHub.archive.restoredKept';
}

// ── «تعلّم من الخطأ» ───────────────────────────────────────────────────────────────────────────────────────────

/** Days the path looks back from a slipped day (that day included). */
export const SLIP_PATH_DAYS = 7;

export interface SlipPath {
  planId: string;
  /** The days before the slip and the slip itself, oldest first, with practice-core's state (only asked days). */
  days: { date: LocalDate; state: DayLogState }[];
  /** «ما الذي صعّب عليك؟» in those days, newest first. */
  hard: { date: LocalDate; text: string }[];
  /** «ما الذي أعانك؟» in those days (what worked before), newest first. */
  helped: { date: LocalDate; text: string }[];
  /** The member's own plan from «حلقة العادة» («ما الذي يعيقك؟», «خطة إن عاق»). */
  obstacle: string | null;
  ifThen: string | null;
  /** Not-done days in a row ending on the slip. */
  run: number;
}

/**
 * The path a habit took to a slipped day: the week before it, what the member wrote was hard or helped, and his own
 * «if … then» plan. Null when the day is not a slip of that habit.
 */
export function slipPath(store: Store, plan: Plan, date: LocalDate, today: LocalDate, opts: PlanDayOptions = {}): SlipPath | null {
  const state = dayLogState(store, plan, date, today, opts);
  if (!countsAsNotDone(state)) return null;
  const from = addDays(date, -(SLIP_PATH_DAYS - 1));
  const days: SlipPath['days'] = [];
  for (let d = from; d <= date; d = addDays(d, 1)) {
    const s = dayLogState(store, plan, d, today, opts);
    if (s === 'notAsked' || s === 'beforeStart' || s === 'archived' || s === 'future') continue;
    days.push({ date: d, state: s });
  }
  let run = 0;
  for (let i = days.length - 1; i >= 0 && countsAsNotDone(days[i]!.state); i--) run++;
  const inWindow = reflectionsOfPlan(store, plan.id).filter((r) => r.date >= from && r.date <= date);
  const loop = plan.loops?.[0];
  return {
    planId: plan.id,
    days,
    hard: inWindow.filter((r) => r.hard).map((r) => ({ date: r.date, text: r.hard as string })),
    helped: inWindow.filter((r) => r.helped).map((r) => ({ date: r.date, text: r.helped as string })),
    obstacle: loop?.obstacle || null,
    ifThen: loop?.ifThen || null,
    run,
  };
}

/** The day's slips: plans whose state on `date` counts as «لم تتم». */
export function slippedPlans(store: Store, date: LocalDate, today: LocalDate, opts: PlanDayOptions & { isPeriodicAct?: (p: Plan) => boolean } = {}): Plan[] {
  return store.plans.filter((p) => !opts.isPeriodicAct?.(p) && countsAsNotDone(dayLogState(store, p, date, today, opts)));
}

// ── Periodic acts ──────────────────────────────────────────────────────────────────────────────────────────────

/** «اليوم», «غدًا», «بعد n أيام», «فات موعده منذ n أيام» as a key and its count. */
export function dueWords(next: LocalDate | null, today: LocalDate): { key: string; count?: number } {
  if (next === null) return { key: 'habitsHub.periodic.noNext' };
  const n = diffDays(today, next);
  if (n < 0) return { key: 'habitsHub.periodic.overdue', count: -n };
  if (n === 0) return { key: 'habitsHub.periodic.today' };
  if (n === 1) return { key: 'habitsHub.periodic.tomorrow' };
  return { key: 'habitsHub.periodic.inDays', count: n };
}

// ── «قضاء الفوائت» ─────────────────────────────────────────────────────────────────────────────────────────────

/** Pace choices (prayers a day) offered as chips; any other number can be typed. */
export const QADA_PACES: readonly number[] = [1, 2, 3, 5, 10];

/** The circle's arc: the share done, clamped to 0…1 (an empty plan reads as 0). */
export function qadaArc(done: number, owed: number): number {
  if (owed <= 0) return 0;
  return Math.max(0, Math.min(1, done / owed));
}

/** The daily pace shown is held at what is left to make up (never below 1). */
export function cappedPace(perDay: number, remaining: number): number {
  return Math.max(1, Math.min(perDay, remaining));
}

/** «تقدير تقريبي»: a span the member enters, at most this many years (each prayer then fits {@link QADA_OWED_MAX}). */
export const QADA_ESTIMATE_MAX_YEARS = 25;
const QADA_ESTIMATE_YEAR_DAYS = 365;
const QADA_ESTIMATE_MONTH_DAYS = 30;
const PRAYERS_A_DAY = 5;

export interface QadaEstimate {
  days: number;
  /** Five prayers a day. */
  total: number;
  /** What fills the form: the total when it fits one count, otherwise `days` for each of the five prayers. */
  owed: Record<QadaKey, number>;
}

/**
 * An approximate count from a span of years and months (five prayers a day): an estimate the member edits and confirms
 * before saving, never a ruling. Null when the span is empty or out of range.
 */
export function qadaEstimate(years: number, months: number): QadaEstimate | null {
  const whole = (v: number, max: number) => Number.isInteger(v) && v >= 0 && v <= max;
  if (!whole(years, QADA_ESTIMATE_MAX_YEARS) || !whole(months, 11)) return null;
  const days = years * QADA_ESTIMATE_YEAR_DAYS + months * QADA_ESTIMATE_MONTH_DAYS;
  if (days === 0) return null;
  const total = days * PRAYERS_A_DAY;
  const perPrayer = total > QADA_OWED_MAX;
  const owed = Object.fromEntries(QADA_KEYS.map((k) => [k, perPrayer ? (k === 'any' ? 0 : days) : k === 'any' ? total : 0])) as Record<QadaKey, number>;
  return { days, total, owed };
}
