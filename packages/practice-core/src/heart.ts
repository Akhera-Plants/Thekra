/**
 * «المقامات الستة» (redesign §4.4): المشارطة («نية اليوم»), المراقبة (one rotating text), المحاسبة (evening and Friday),
 * المعاقبة («التزام شخصي», opt-in, never called a penalty), المجاهدة («أقل ما يمكن») and المعاتبة («رسالة إلى نفسي»).
 *
 * Everything here is private and device-local: {@link HeartData} is kept by each client beside its store (never in the
 * synced `Store`, never sent to the server). Round 5 (F-08 a): the pledge set-up is gone; after two missed days
 * «صلّحها» offers one good deed for the day ({@link makeUpOffer}), and the choice is kept in {@link HeartData.makeUps}.
 * Old pledges still parse (so stored data never breaks), but no new code needs them. Only the step chosen in a Friday review touches a plan (through the usual
 * `increase` / `decreaseTo`), because the plan's amount is synced anyway.
 *
 * Wording rules for the clients: calm, no guilt, no points or comparisons; a pledge is the user's own word to himself,
 * never «عقوبة». Pure; inputs are never mutated.
 */
import { methodConfig } from './method-config.js';
import {
  addDays,
  DEFAULT_REVIEW_DAY,
  diffDays,
  isIsoTime,
  isValidDate,
  isValidTime,
  isWeekday,
  nowIso,
  toDayNumber,
  weekday,
  type IsoTime,
  type LocalDate,
  type LocalTime,
} from './dates.js';
import { missedDayBefore, planAsksOn, type PlanDayOptions } from './agenda.js';
import { isHardDay } from './day-state.js';
import { baseAmount, canIncrease, decreaseTo, increase, isPaused, isPeopleRight, LADDER, minimumOf, requiredOn, type Plan } from './plan.js';
import { logForDay } from './streak.js';
import { isExcused, reviewDayOf, updateSettings, type Store } from './storage.js';

export const HEART_VERSION = 1;
/** «عهد اليوم», «رسالة إلى نفسي» and a pledge's own text: one line. */
export const HEART_LINE_MAX = 140;
/** Round 8: the review forms' own-words fields («ما أعانك؟», «ما صعّب عليك؟», «ماذا ستغيّر؟»), as long as a self message. */
export const REVIEW_NOTE_MAX = 280;
/** Round 8: hard habits listed with a step choice in the weekly review (the weakest). */
export const REVIEW_STEP_ROWS = 3;
/** Days of intentions and evening reviews kept on the device. */
export const HEART_DAYS_KEPT = 60;
/** Weekly reviews kept (two years of Fridays). */
export const WEEKLY_KEPT = 104;
export const MAX_PLEDGES = 20;
/** «نية اليوم» is offered until this time. */
export const INTENTION_UNTIL: LocalTime = '12:00';
/** The evening review appears from this time unless the user chose another ({@link HeartPrefs}.eveningFrom). */
export const EVENING_FROM: LocalTime = '19:00';
/** A weekly review skipped on its day is still offered the next day until this time. */
export const NEXT_DAY_UNTIL: LocalTime = '12:00';
/** @deprecated The weekly review's day is the user's choice now; use {@link NEXT_DAY_UNTIL}. */
export const SATURDAY_UNTIL: LocalTime = NEXT_DAY_UNTIL;
/** How far back a pledge looks for two missed days in a row. */
export const PLEDGE_LOOKBACK_DAYS = 14;

/** The switches of «نية اليوم» and «المحاسبة». */
export interface HeartPrefs {
  /** «نية اليوم»: opt-in. */
  intention: boolean;
  /** The one-time card that offers «نية اليوم» was dismissed. */
  intentionOfferDismissed: boolean;
  /** The evening review card from {@link HeartPrefs.eveningFrom}: opt-in. */
  eveningReview: boolean;
  /** When the evening review appears (and its reminder rings, on the clients): the user's choice. */
  eveningFrom: LocalTime;
  /** The weekly review card (the key keeps its first name, Friday's): on by default. */
  fridayReview: boolean;
  /**
   * @deprecated The weekly review's day is `Settings.reviewDay` now (synced; read it with `reviewDayOf`). Still parsed so
   * {@link adoptHeartReviewDay} can move a device's earlier choice into the settings once.
   */
  reviewDay: number;
  /** «التزام شخصي»: opt-in. */
  pledges: boolean;
  /** «حلقة العادة» and «الاستمرار: ثلاث حقائق» were shown once (after the first habit). */
  cardsSeen: boolean;
}

export const DEFAULT_HEART_PREFS: HeartPrefs = {
  intention: false,
  intentionOfferDismissed: false,
  eveningReview: false,
  eveningFrom: EVENING_FROM,
  fridayReview: true,
  reviewDay: DEFAULT_REVIEW_DAY,
  pledges: false,
  cardsSeen: false,
};

/** «اليوم أعاهد الله على: …»: the habits ticked and an optional line of the user's own. */
export interface DayIntention {
  date: LocalDate;
  planIds: string[];
  pledge?: string;
}

export type PledgeKept = 'yes' | 'partly' | 'no';

export interface EveningReview {
  date: LocalDate;
  /** «هل وفيت بعهد اليوم؟», only when a line was set that day. */
  kept?: PledgeKept;
  /** Round 8: «ما أعانك اليوم؟», the member's own words (≤ {@link REVIEW_NOTE_MAX}). */
  helped?: string;
  /** Round 8: «ما صعّب عليك اليوم؟». */
  hard?: string;
  /** Round 8: «خطوة لغد», one line. */
  tomorrow?: string;
}

export type HeartFeeling = 'present' | 'middle' | 'hard';
export type StepChoice = 'increase' | 'lighten' | 'keep';
export const HEART_FEELINGS: readonly HeartFeeling[] = ['present', 'middle', 'hard'];
export const STEP_CHOICES: readonly StepChoice[] = ['increase', 'lighten', 'keep'];

/** One plan in a weekly review, with its title then (the plan may be gone when the review is read again). */
export interface ReviewPlan {
  planId: string;
  title: string;
  /** Asked days missed that week (0 for the steady ones). */
  missed: number;
}

export interface WeeklyReview {
  /** The Friday that closes the week (the week is the seven days ending on it). */
  weekOf: LocalDate;
  steady: ReviewPlan[];
  weak: ReviewPlan[];
  /** The first of {@link steps} (the one choice of rounds before 8; old data has only this). */
  step?: { planId: string; choice: StepChoice };
  /** Round 8: one chosen step per listed hard habit (at most {@link REVIEW_STEP_ROWS}); each is applied to its plan. */
  steps?: { planId: string; choice: StepChoice }[];
  heart?: HeartFeeling;
  /** Round 8: «ما الذي أعانك هذا الأسبوع؟» (≤ {@link REVIEW_NOTE_MAX}). */
  helped?: string;
  /** Round 8: «ما الذي صعّب عليك؟». */
  hard?: string;
  /** Round 8: «ماذا ستغيّر الأسبوع القادم؟». */
  change?: string;
  /** Round 8: an optional line beside the heart feeling (≤ {@link HEART_LINE_MAX}). */
  heartNote?: string;
  /** «رسالة إلى نفسي»: shown first on «ورد اليوم» the next Friday. */
  message?: string;
  /** The message was read («المعاتبة»). */
  messageSeen?: true;
  savedAt: IsoTime;
}

/** The habits of a saved review as they are shown: one saved before 2026-12-22 may still count people's rights, which no number measures. */
export function reviewHabits(review: Pick<WeeklyReview, 'steady' | 'weak'>, plans: readonly Plan[]): Pick<WeeklyReview, 'steady' | 'weak'> {
  const rights = new Set(plans.filter((p) => isPeopleRight(p)).map((p) => p.id));
  const isCounted = (row: ReviewPlan) => !rights.has(row.planId);
  return { steady: review.steady.filter(isCounted), weak: review.weak.filter(isCounted) };
}

/**
 * What the user does when a habit is missed two days in a row: a good deed that wipes out sins (each with its evidence
 * on the clients), `sadaqah` with the user's own amount, or a `custom` line. One per habit, chosen per habit.
 */
export const PLEDGE_DEEDS = [
  'birr',
  'istighfar',
  'salawat',
  'tasbih',
  'tahlil',
  'sawm',
  'qiyam',
  'rakatain',
  'masjid',
  'adhkar',
  'quran',
  'saqy',
] as const;
export type PledgeDeed = (typeof PLEDGE_DEEDS)[number];
export type PledgeAction = PledgeDeed | 'sadaqah' | 'custom';
export const PLEDGE_ACTIONS: readonly PledgeAction[] = [...PLEDGE_DEEDS, 'sadaqah', 'custom'];

/**
 * «إن فاتتني يومين متتاليين: …».
 * @deprecated Round 5 (F-08 a) removed the pledge set-up; use {@link makeUpOffer} / {@link chooseMakeUp}. Still parsed.
 */
export interface Pledge {
  id: string;
  planId: string;
  action: PledgeAction;
  /** `sadaqah`: what (e.g. an amount); `custom`: the whole line. */
  text?: string;
  createdOn: LocalDate;
  /** The trigger days the user marked «وفيت به». */
  kept: LocalDate[];
}

/**
 * «أتبع السيئة الحسنة: اختر عملًا واحدًا اليوم» (round 5, F-08 a): the good deed a member chose after a habit was
 * missed two asked days in a row. One per (plan, trigger day). The word «make-up» here is this deed, not the
 * missed act done later (`make-up.ts`).
 */
export interface MakeUpDeed {
  planId: string;
  /** The trigger day: the later of the two missed days ({@link missedTwiceOn}). */
  on: LocalDate;
  /** The day the deed was chosen (to be done that day). */
  date: LocalDate;
  action: PledgeAction;
  /** `sadaqah`: what (e.g. an amount); `custom`: the whole line. */
  text?: string;
  /** «فعلته»: the member marked it done. */
  done?: true;
}

/** Make-up choices kept on the device (the newest win). */
export const MAX_MAKE_UPS = 60;

export interface HeartData {
  v: typeof HEART_VERSION;
  prefs: HeartPrefs;
  intentions: DayIntention[];
  evenings: EveningReview[];
  weekly: WeeklyReview[];
  /** @deprecated Round 5: parsed so old data stays readable; nothing new writes it. */
  pledges: Pledge[];
  /** Round 5 (F-08 a): the good deeds chosen in «صلّحها». Absent or empty: none. */
  makeUps?: MakeUpDeed[];
  /**
   * «رسائلي إلى نفسي» (round 6, C-02c): the member's own list (add / edit / delete, at most {@link SELF_MESSAGES_MAX}).
   * Device-local like the rest of HeartData (never synced, never sent): private words, and HeartData has never left the
   * device. Absent or empty: none.
   */
  messages?: SelfMessage[];
}

/** «رسائلي إلى نفسي» kept at most (round 6). */
export const SELF_MESSAGES_MAX = 10;
/** Characters of one message. */
export const SELF_MESSAGE_MAX_LENGTH = 280;

/**
 * When a message shows again by itself (beta notes 2026-12), the member's choice while writing it, several allowed:
 * - `moment`: in «لحظة مجاهدة» (the only place before; the default);
 * - `slip`: on «اليوم» when a habit was missed the day before and is not done yet (agenda `missedDayBefore`);
 * - `hardDay`: on «اليوم» when the day is a hard one («حال يومي», day-state `isHardDay`).
 * Always as one quiet card on the page, never in a notification.
 */
export const SELF_MESSAGE_MOMENTS = ['moment', 'slip', 'hardDay'] as const;
export type SelfMessageMoment = (typeof SELF_MESSAGE_MOMENTS)[number];
/** A message written before the choice existed, or without one: «لحظة مجاهدة» only. */
export const DEFAULT_SELF_MESSAGE_MOMENTS: readonly SelfMessageMoment[] = ['moment'];

/** One message the member wrote to himself (round 6). Optionally tied to a habit (the skippable step of «أضف»). */
export interface SelfMessage {
  id: string;
  text: string;
  /** The habit it was written for, when written in the add-habit flow. */
  planId?: string;
  /**
   * Where it shows again by itself, in {@link SELF_MESSAGE_MOMENTS} order. Absent: {@link DEFAULT_SELF_MESSAGE_MOMENTS}
   * (stored only when it differs). Empty: only in the list.
   */
  showOn?: SelfMessageMoment[];
  createdAt: IsoTime;
  updatedAt: IsoTime;
}

/**
 * Optional suggestions while the message field is empty (beta notes 2026-12), one at a time. The clients own the words
 * (`practice.selfMessages.prompts.<key>`): «لماذا بدأت هذه العادة؟», «ماذا تحبّ أن تتذكّر حين يصيبك الفتور؟», «ما الكلام
 * الذي تحتاج أن تسمعه من نفسك إن تعثّرت؟», «ما الذي يعينك على الرجوع بعد الانقطاع؟».
 */
export const SELF_MESSAGE_PROMPT_KEYS = ['whyStarted', 'remember', 'ifSlipped', 'return'] as const;
export type SelfMessagePromptKey = (typeof SELF_MESSAGE_PROMPT_KEYS)[number];

/** The suggestion for a seed (e.g. the day number plus the messages written): each seed turns to the next one. */
export function selfMessagePrompt(seed: number): SelfMessagePromptKey {
  const n = SELF_MESSAGE_PROMPT_KEYS.length;
  return SELF_MESSAGE_PROMPT_KEYS[((Math.trunc(seed) % n) + n) % n] as SelfMessagePromptKey;
}

/** Known moments only, unique, in {@link SELF_MESSAGE_MOMENTS} order; null when `raw` is not an array. */
export function parseSelfMessageMoments(raw: unknown): SelfMessageMoment[] | null {
  if (!Array.isArray(raw)) return null;
  return SELF_MESSAGE_MOMENTS.filter((m) => raw.includes(m));
}

/** Where a message shows again by itself. */
export function messageMoments(m: Pick<SelfMessage, 'showOn'>): SelfMessageMoment[] {
  return m.showOn ? [...m.showOn] : [...DEFAULT_SELF_MESSAGE_MOMENTS];
}

/** The value to store: absent for the default (or no list), else the clean list. */
function momentsToStore(raw: unknown): SelfMessageMoment[] | undefined {
  const clean = parseSelfMessageMoments(raw);
  if (clean === null) return undefined;
  return clean.length === DEFAULT_SELF_MESSAGE_MOMENTS.length && clean.every((m, i) => m === DEFAULT_SELF_MESSAGE_MOMENTS[i]) ? undefined : clean;
}

export function emptyHeart(): HeartData {
  return { v: HEART_VERSION, prefs: { ...DEFAULT_HEART_PREFS }, intentions: [], evenings: [], weekly: [], pledges: [] };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** One line of the user's own words: trimmed, single spaces, at most {@link HEART_LINE_MAX} characters; empty → undefined. */
export function cleanLine(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const line = value.replace(/\s+/g, ' ').trim().slice(0, HEART_LINE_MAX).trim();
  return line.length > 0 ? line : undefined;
}

/** Round 8: one field of a review form: trimmed, single spaces, at most {@link REVIEW_NOTE_MAX}; empty → undefined. */
export function cleanNote(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.replace(/\s+/g, ' ').trim().slice(0, REVIEW_NOTE_MAX).trim();
  return text.length > 0 ? text : undefined;
}

/** Copies the cleaned own-words fields `keys` of `from` onto `to` (empty ones are left out). */
function copyNotes<T extends object>(to: T, from: Record<string, unknown>, keys: readonly string[]): T {
  for (const k of keys) {
    const v = cleanNote(from[k]);
    if (v) (to as Record<string, unknown>)[k] = v;
  }
  return to;
}

function parseSteps(value: unknown): { planId: string; choice: StepChoice }[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: { planId: string; choice: StepChoice }[] = [];
  for (const v of value) {
    if (!isRecord(v) || typeof v.planId !== 'string' || !STEP_CHOICES.includes(v.choice as StepChoice) || seen.has(v.planId)) continue;
    seen.add(v.planId);
    out.push({ planId: v.planId, choice: v.choice as StepChoice });
  }
  return out.slice(0, REVIEW_STEP_ROWS);
}

/** The steps of a review: `steps`, else the single old `step`. */
export function reviewSteps(review: Pick<WeeklyReview, 'step' | 'steps'>): { planId: string; choice: StepChoice }[] {
  return review.steps && review.steps.length > 0 ? review.steps : review.step ? [review.step] : [];
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === 'string' && v.length > 0))] : [];
}

function reviewPlans(value: unknown): ReviewPlan[] {
  if (!Array.isArray(value)) return [];
  const out: ReviewPlan[] = [];
  for (const v of value) {
    if (!isRecord(v) || typeof v.planId !== 'string' || typeof v.title !== 'string') continue;
    const missed = typeof v.missed === 'number' && Number.isInteger(v.missed) && v.missed >= 0 ? v.missed : 0;
    out.push({ planId: v.planId, title: v.title.slice(0, 200), missed });
  }
  return out;
}

function byDate<T extends { date: LocalDate }>(items: T[]): T[] {
  const map = new Map<LocalDate, T>();
  for (const item of items) map.set(item.date, item);
  return [...map.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-HEART_DAYS_KEPT);
}

/** Never throws: anything invalid is dropped, never the rest. */
export function parseHeart(json: unknown): HeartData {
  let raw: unknown = json;
  if (typeof json === 'string') {
    try {
      raw = JSON.parse(json);
    } catch {
      return emptyHeart();
    }
  }
  if (!isRecord(raw) || raw.v !== HEART_VERSION) return emptyHeart();
  const out = emptyHeart();
  if (isRecord(raw.prefs)) {
    for (const k of Object.keys(DEFAULT_HEART_PREFS) as (keyof HeartPrefs)[]) {
      const v = raw.prefs[k];
      if (k === 'eveningFrom') {
        if (isValidTime(v)) out.prefs.eveningFrom = v as LocalTime;
      } else if (k === 'reviewDay') {
        if (isWeekday(v)) out.prefs.reviewDay = v;
      } else if (typeof v === 'boolean') {
        out.prefs[k] = v;
      }
    }
  }
  const intentions: DayIntention[] = [];
  for (const v of Array.isArray(raw.intentions) ? raw.intentions : []) {
    if (!isRecord(v) || !isValidDate(v.date)) continue;
    const pledge = cleanLine(v.pledge);
    intentions.push({ date: v.date, planIds: strings(v.planIds), ...(pledge ? { pledge } : {}) });
  }
  out.intentions = byDate(intentions);
  const evenings: EveningReview[] = [];
  for (const v of Array.isArray(raw.evenings) ? raw.evenings : []) {
    if (!isRecord(v) || !isValidDate(v.date)) continue;
    const kept = v.kept === 'yes' || v.kept === 'partly' || v.kept === 'no' ? v.kept : undefined;
    evenings.push(copyNotes({ date: v.date, ...(kept ? { kept } : {}) } as EveningReview, v, ['helped', 'hard', 'tomorrow']));
  }
  out.evenings = byDate(evenings);
  const weekly = new Map<LocalDate, WeeklyReview>();
  for (const v of Array.isArray(raw.weekly) ? raw.weekly : []) {
    if (!isRecord(v) || !isValidDate(v.weekOf) || !isIsoTime(v.savedAt)) continue;
    const review: WeeklyReview = { weekOf: v.weekOf, steady: reviewPlans(v.steady), weak: reviewPlans(v.weak), savedAt: v.savedAt };
    if (isRecord(v.step) && typeof v.step.planId === 'string' && STEP_CHOICES.includes(v.step.choice as StepChoice)) {
      review.step = { planId: v.step.planId, choice: v.step.choice as StepChoice };
    }
    const steps = parseSteps(v.steps);
    if (steps.length > 0) {
      review.steps = steps;
      review.step = steps[0];
    }
    if (HEART_FEELINGS.includes(v.heart as HeartFeeling)) review.heart = v.heart as HeartFeeling;
    copyNotes(review, v, ['helped', 'hard', 'change']);
    const heartNote = cleanLine(v.heartNote);
    if (heartNote) review.heartNote = heartNote;
    const message = cleanLine(v.message);
    if (message) review.message = message;
    if (v.messageSeen === true) review.messageSeen = true;
    weekly.set(review.weekOf, review);
  }
  out.weekly = [...weekly.values()].sort((a, b) => (a.weekOf < b.weekOf ? -1 : 1)).slice(-WEEKLY_KEPT);
  const pledges: Pledge[] = [];
  for (const v of Array.isArray(raw.pledges) ? raw.pledges : []) {
    if (!isRecord(v) || typeof v.id !== 'string' || typeof v.planId !== 'string' || !isValidDate(v.createdOn)) continue;
    if (!PLEDGE_ACTIONS.includes(v.action as PledgeAction)) continue;
    const text = cleanLine(v.text);
    if (v.action === 'custom' && !text) continue;
    const kept = strings(v.kept).filter(isValidDate).sort().slice(-HEART_DAYS_KEPT);
    pledges.push({ id: v.id, planId: v.planId, action: v.action as PledgeAction, ...(text ? { text } : {}), createdOn: v.createdOn, kept });
  }
  out.pledges = pledges.slice(0, MAX_PLEDGES);
  const makeUps = parseMakeUps(raw.makeUps);
  if (makeUps.length > 0) out.makeUps = makeUps;
  const messages = parseSelfMessages(raw.messages);
  if (messages.length > 0) out.messages = messages;
  return out;
}

/** One message cleaned: single spaces kept per line, trimmed, at most {@link SELF_MESSAGE_MAX_LENGTH}; empty → undefined. */
export function cleanSelfMessage(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.replace(/[ \t]+/g, ' ').trim().slice(0, SELF_MESSAGE_MAX_LENGTH).trim();
  return text.length > 0 ? text : undefined;
}

/** Valid messages, unique ids (the later wins), oldest first, at most {@link SELF_MESSAGES_MAX}. Never throws. */
export function parseSelfMessages(raw: unknown): SelfMessage[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, SelfMessage>();
  for (const v of raw) {
    if (!isRecord(v) || typeof v.id !== 'string' || v.id.length === 0 || v.id.length > 64) continue;
    const text = cleanSelfMessage(v.text);
    if (!text || !isIsoTime(v.createdAt) || !isIsoTime(v.updatedAt)) continue;
    const m: SelfMessage = { id: v.id, text, createdAt: v.createdAt, updatedAt: v.updatedAt };
    if (typeof v.planId === 'string' && v.planId.length > 0) m.planId = v.planId;
    const showOn = momentsToStore(v.showOn);
    if (showOn) m.showOn = showOn;
    byId.delete(m.id);
    byId.set(m.id, m);
  }
  return [...byId.values()].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0)).slice(0, SELF_MESSAGES_MAX);
}

/** «رسائلي إلى نفسي», newest first. With `planId`, only that habit's. */
export function selfMessages(data: Pick<HeartData, 'messages'>, planId?: string): SelfMessage[] {
  return [...(data.messages ?? [])].filter((m) => planId === undefined || m.planId === planId).reverse();
}

/** The messages that show by themselves at `moment`, newest first. */
export function selfMessagesFor(data: Pick<HeartData, 'messages'>, moment: SelfMessageMoment): SelfMessage[] {
  return selfMessages(data).filter((m) => messageMoments(m).includes(moment));
}

/** Options of {@link dayMessage}: the plan days, and which plans are periodic acts (never a «slip»). */
export interface DayMessageOptions extends PlanDayOptions {
  isPeriodicAct?: (plan: Plan) => boolean;
}

/**
 * The one message for «اليوم» on `date`, or null: on a hard day one of the `hardDay` messages; else, when a habit asked
 * yesterday was missed and nothing is logged for it yet today, one of the `slip` messages (a message written for that
 * habit first). The pick turns with the day, so the same message stays all day.
 */
export function dayMessage(
  data: Pick<HeartData, 'messages'>,
  store: Store,
  date: LocalDate,
  opts: DayMessageOptions = {},
): { message: SelfMessage; moment: Exclude<SelfMessageMoment, 'moment'> } | null {
  const pick = (list: SelfMessage[]) => list[toDayNumber(date) % list.length] ?? null;
  if (isHardDay(store, date)) {
    const list = selfMessagesFor(data, 'hardDay');
    const message = list.length > 0 ? pick(list) : null;
    if (message) return { message, moment: 'hardDay' };
  }
  const list = selfMessagesFor(data, 'slip');
  if (list.length === 0) return null;
  const slipped = new Set(
    store.plans
      .filter((p) => !isPaused(p) && !opts.isPeriodicAct?.(p) && planAsksOn(p, date, opts) && (p.log[date] ?? 0) <= 0 && missedDayBefore(store, p, date, opts))
      .map((p) => p.id),
  );
  if (slipped.size === 0) return null;
  const own = list.filter((m) => m.planId !== undefined && slipped.has(m.planId));
  const message = pick(own.length > 0 ? own : list);
  return message ? { message, moment: 'slip' } : null;
}

export type SelfMessageError = 'empty' | 'full' | 'unknown';

/** Why a message cannot be added (or, with `id`, edited), or null. */
export function selfMessageError(data: Pick<HeartData, 'messages'>, text: string, id?: string): SelfMessageError | null {
  if (!cleanSelfMessage(text)) return 'empty';
  const list = data.messages ?? [];
  if (id !== undefined) return list.some((m) => m.id === id) ? null : 'unknown';
  return list.length >= SELF_MESSAGES_MAX ? 'full' : null;
}

/**
 * Adds a message. `showOn` is where it shows again by itself (absent: «لحظة مجاهدة» only). Throws when it is empty, the
 * list is full or the id is used.
 */
export function addSelfMessage(
  data: HeartData,
  input: { id: string; text: string; planId?: string; showOn?: readonly SelfMessageMoment[] },
  now: IsoTime = nowIso(),
): HeartData {
  const err = selfMessageError(data, input.text);
  if (err) throw new RangeError(`Cannot add the message: ${err}`);
  if ((data.messages ?? []).some((m) => m.id === input.id)) throw new RangeError('A message with this id exists');
  const m: SelfMessage = { id: input.id, text: cleanSelfMessage(input.text) as string, createdAt: now, updatedAt: now };
  if (input.planId) m.planId = input.planId;
  const showOn = momentsToStore(input.showOn);
  if (showOn) m.showOn = showOn;
  return { ...data, messages: [...(data.messages ?? []), m] };
}

/** Changes a message's text. Throws when it is empty or unknown. */
export function editSelfMessage(data: HeartData, id: string, text: string, now: IsoTime = nowIso()): HeartData {
  const err = selfMessageError(data, text, id);
  if (err) throw new RangeError(`Cannot edit the message: ${err}`);
  return { ...data, messages: (data.messages ?? []).map((m) => (m.id === id ? { ...m, text: cleanSelfMessage(text) as string, updatedAt: now } : m)) };
}

/** Changes where a message shows again by itself. No-op when unchanged or unknown. */
export function setSelfMessageMoments(data: HeartData, id: string, showOn: readonly SelfMessageMoment[], now: IsoTime = nowIso()): HeartData {
  const target = (data.messages ?? []).find((m) => m.id === id);
  const moments = momentsToStore(showOn);
  if (!target || JSON.stringify(target.showOn) === JSON.stringify(moments)) return data;
  return {
    ...data,
    messages: (data.messages ?? []).map((m) => {
      if (m.id !== id) return m;
      const { showOn: _old, ...rest } = m;
      return moments ? { ...rest, showOn: moments, updatedAt: now } : { ...rest, updatedAt: now };
    }),
  };
}

/** Deletes a message (no-op when unknown). */
export function removeSelfMessage(data: HeartData, id: string): HeartData {
  const messages = (data.messages ?? []).filter((m) => m.id !== id);
  const out: HeartData = { ...data, messages };
  if (messages.length === 0) delete out.messages;
  return out;
}

/** Valid make-up choices, one per (plan, trigger day) (the later in the list wins), oldest first, at most {@link MAX_MAKE_UPS}. Never throws. */
export function parseMakeUps(raw: unknown): MakeUpDeed[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, MakeUpDeed>();
  for (const v of raw) {
    if (!isRecord(v) || typeof v.planId !== 'string' || v.planId.length === 0 || !isValidDate(v.on) || !isValidDate(v.date)) continue;
    if (!PLEDGE_ACTIONS.includes(v.action as PledgeAction)) continue;
    const text = cleanLine(v.text);
    if (v.action === 'custom' && !text) continue;
    const item: MakeUpDeed = { planId: v.planId, on: v.on, date: v.date, action: v.action as PledgeAction };
    if (text && (v.action === 'custom' || v.action === 'sadaqah')) item.text = text;
    if (v.done === true) item.done = true;
    const key = `${item.planId}|${item.on}`;
    byKey.delete(key);
    byKey.set(key, item);
  }
  return [...byKey.values()].sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0)).slice(-MAX_MAKE_UPS);
}

export function serializeHeart(data: HeartData): string {
  return JSON.stringify(data);
}

export function setHeartPrefs(data: HeartData, patch: Partial<HeartPrefs>): HeartData {
  return { ...data, prefs: { ...data.prefs, ...patch } };
}

// ── المشارطة: «نية اليوم» ────────────────────────────────────────────────────────────────────────────────────

export function intentionOf(data: HeartData, date: LocalDate): DayIntention | undefined {
  return data.intentions.find((i) => i.date === date);
}

/**
 * What the top of «ورد اليوم» shows for «نية اليوم» until noon: `offer` (the one-time card that offers the setting),
 * `card` (the intention to make), `made` (one line: the intention of today), or null.
 */
export function intentionState(data: HeartData, date: LocalDate, time: LocalTime): 'offer' | 'card' | 'made' | null {
  if (time >= INTENTION_UNTIL) return null;
  if (!data.prefs.intention) return data.prefs.intentionOfferDismissed ? null : 'offer';
  return intentionOf(data, date) ? 'made' : 'card';
}

/** «عاهدت»: saves today's intention (replacing an earlier one of the same day). */
export function makeIntention(data: HeartData, input: { date: LocalDate; planIds: readonly string[]; pledge?: string }): HeartData {
  if (!isValidDate(input.date)) throw new RangeError('Invalid date');
  const pledge = cleanLine(input.pledge);
  const intention: DayIntention = { date: input.date, planIds: [...new Set(input.planIds)], ...(pledge ? { pledge } : {}) };
  return { ...data, intentions: byDate([...data.intentions.filter((i) => i.date !== input.date), intention]) };
}

// ── المحاسبة: the evening ────────────────────────────────────────────────────────────────────────────────────

export function eveningOf(data: HeartData, date: LocalDate): EveningReview | undefined {
  return data.evenings.find((e) => e.date === date);
}

/** The evening card shows from the user's time ({@link HeartPrefs.eveningFrom}) when on and today's review is not saved. */
export function eveningCardVisible(data: HeartData, date: LocalDate, time: LocalTime): boolean {
  return data.prefs.eveningReview && time >= data.prefs.eveningFrom && !eveningOf(data, date);
}

export function saveEvening(data: HeartData, review: EveningReview): HeartData {
  if (!isValidDate(review.date)) throw new RangeError('Invalid date');
  const clean = copyNotes<EveningReview>(review.kept ? { date: review.date, kept: review.kept } : { date: review.date }, review as unknown as Record<string, unknown>, ['helped', 'hard', 'tomorrow']);
  return { ...data, evenings: byDate([...data.evenings.filter((e) => e.date !== review.date), clean]) };
}

// ── المحاسبة: the week ───────────────────────────────────────────────────────────────────────────────────────

export function weeklyOf(data: HeartData, weekOf: LocalDate): WeeklyReview | undefined {
  return data.weekly.find((w) => w.weekOf === weekOf);
}

/**
 * The review day whose weekly review is due now, or null: on the user's review day (`reviewDay`, the store's
 * `reviewDayOf`; all day), and the next day before {@link NEXT_DAY_UNTIL} when it was skipped. Off when the setting is
 * off or the review is saved.
 */
export function weeklyReviewDue(data: HeartData, date: LocalDate, time: LocalTime, reviewDay: number): LocalDate | null {
  if (!data.prefs.fridayReview) return null;
  const day = weekday(date);
  const due = day === reviewDay ? date : day === (reviewDay + 1) % 7 && time < NEXT_DAY_UNTIL ? addDays(date, -1) : null;
  if (!due || weeklyOf(data, due)) return null;
  return due;
}

export interface WeekPlanSummary {
  planId: string;
  /** Asked days in the week up to the review day (excused days and pauses left out). */
  asked: number;
  done: number;
  missed: number;
}

/**
 * The week closing on `weekOf` (its seven days), per plan that asked something: «ما ثبتَّ عليه» (nothing missed) and
 * «أين ضعفت» (missed days, most first). Days after `today` are not counted yet; people's rights are not counted at all.
 */
export function weekSummary(
  store: Store,
  weekOf: LocalDate,
  today: LocalDate,
  opts: PlanDayOptions = {},
): { steady: WeekPlanSummary[]; weak: WeekPlanSummary[] } {
  const from = addDays(weekOf, -6);
  const to = weekOf < today ? weekOf : today;
  const rows: WeekPlanSummary[] = [];
  for (const plan of store.plans) {
    if (isPeopleRight(plan)) continue;
    let asked = 0;
    let done = 0;
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (isExcused(store, d) || !planAsksOn(plan, d, opts)) continue;
      asked++;
      if ((plan.log[d] ?? 0) > 0) done++;
    }
    if (asked > 0) rows.push({ planId: plan.id, asked, done, missed: asked - done });
  }
  return {
    steady: rows.filter((r) => r.missed === 0),
    weak: rows.filter((r) => r.missed > 0).sort((a, b) => b.missed - a.missed),
  };
}

/** The ladder value just below `amount`, or null at the bottom. */
export function previousStep(amount: number): number | null {
  let best: number | null = null;
  for (const v of LADDER) if (v < amount) best = v;
  return best;
}

/**
 * The amount «خفّف» lowers a plan to: the ladder step below, never under the plan's «القدر الأدنى» (round 6); null when
 * the plan is already at its floor.
 */
export function lighterAmount(plan: Plan): number | null {
  const base = baseAmount(plan);
  const lower = previousStep(base);
  if (lower === null) return null;
  const floored = plan.minimum !== undefined ? Math.max(lower, plan.minimum) : lower;
  return floored < base ? floored : null;
}

/**
 * «خطوة للأسبوع القادم» choices of a plan: «زِد خطوة» only where allowed (`canIncrease`), «خفّف» when there is a lower
 * step and the habit has no method (round 9, م9: under «منهجية الزلّات» a lasting cut comes only after a relapse).
 */
export function stepChoices(plan: Plan, today: LocalDate): StepChoice[] {
  const out: StepChoice[] = [];
  if (!isPaused(plan) && canIncrease(plan, today)) out.push('increase');
  if (!plan.method && lighterAmount(plan) !== null) out.push('lighten');
  out.push('keep');
  return out;
}

/** Applies the chosen step to the plan (one ladder step up or down, or nothing). */
export function applyStep(plan: Plan, choice: StepChoice, today: LocalDate, now: IsoTime = nowIso()): Plan {
  if (choice === 'increase') return increase(plan, today, now);
  if (choice === 'lighten') {
    const lower = lighterAmount(plan);
    return lower === null ? plan : decreaseTo(plan, lower, today, now);
  }
  return plan;
}

export function saveWeeklyReview(data: HeartData, review: Omit<WeeklyReview, 'savedAt'>, now: IsoTime = nowIso()): HeartData {
  if (!isValidDate(review.weekOf)) throw new RangeError('Invalid weekOf');
  const message = cleanLine(review.message);
  const clean: WeeklyReview = { weekOf: review.weekOf, steady: review.steady, weak: review.weak, savedAt: now };
  const steps = parseSteps(review.steps ?? (review.step ? [review.step] : []));
  if (steps.length > 0) {
    clean.steps = steps;
    clean.step = steps[0];
  }
  if (review.heart) clean.heart = review.heart;
  if (review.messageSeen) clean.messageSeen = true;
  copyNotes(clean, review as unknown as Record<string, unknown>, ['helped', 'hard', 'change']);
  const heartNote = cleanLine(review.heartNote);
  if (heartNote) clean.heartNote = heartNote;
  if (message) clean.message = message;
  const weekly = [...data.weekly.filter((w) => w.weekOf !== review.weekOf), clean]
    .sort((a, b) => (a.weekOf < b.weekOf ? -1 : 1))
    .slice(-WEEKLY_KEPT);
  return { ...data, weekly };
}

/**
 * Round 8: what the member wrote as the daily answers «ما الذي أعانك…؟» / «ما الذي صعّب عليك…؟» between `from` and `to`
 * (habit reflections and «تخفّف» check-ins), newest day first, each text once. Offered as one-tap chips in the review forms.
 */
export function periodAnswers(store: Pick<Store, 'reflections' | 'programs'>, from: LocalDate, to: LocalDate): { helped: string[]; hard: string[] } {
  const rows: { date: LocalDate; helped?: string; hard?: string }[] = [
    ...(store.reflections ?? []),
    ...store.programs.flatMap((p) => p.checkIns),
  ].filter((r) => r.date >= from && r.date <= to);
  rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const pick = (key: 'helped' | 'hard') => [...new Set(rows.map((r) => cleanNote(r[key])).filter((v): v is string => v !== undefined))];
  return { helped: pick('helped'), hard: pick('hard') };
}

/** Weekly reviews, newest first («المحاسبة» in «سجلّي»). */
export function reviewHistory(data: HeartData): WeeklyReview[] {
  return [...data.weekly].sort((a, b) => (a.weekOf < b.weekOf ? 1 : -1));
}

/**
 * The one-time move of a device's review day (the old `HeartPrefs.reviewDay`) into the synced settings: when the device
 * had chosen a day other than Friday, the settings take it unless they already hold a day of their own, and the device
 * pref goes back to Friday so the move never repeats (and never overrides a later choice made on another device).
 * Null when there is nothing to move.
 */
export function adoptHeartReviewDay(store: Store, data: HeartData, now: IsoTime = nowIso()): { store: Store; heart: HeartData } | null {
  if (data.prefs.reviewDay === DEFAULT_REVIEW_DAY) return null;
  const next = store.settings.reviewDay === undefined ? updateSettings(store, { reviewDay: data.prefs.reviewDay }, now) : store;
  return { store: next, heart: setHeartPrefs(data, { reviewDay: DEFAULT_REVIEW_DAY }) };
}

/**
 * Optional questions on «محاسبة النفس» (beta notes 2026-12): never fields, never required. The clients own the words
 * (`practice.review.prompts.<key>`): «ما النعمة التي شعرت بها هذا الأسبوع؟», «على أي شيء أعانك الله هذا الأسبوع؟», «هل
 * عليك حقّ لأحد تحتاج أن تؤدّيه؟», «ما الموقف الذي تمنّيت لو أحسنت التصرّف فيه؟», «ما الذي أعانك على الطاعة، وما الذي
 * عطّلك عنها؟», «ما الخطوة الصغيرة التي تبدأ بها أسبوعك القادم؟».
 */
export const WEEKLY_PROMPT_KEYS = ['blessing', 'helpedByAllah', 'rights', 'betterDone', 'obedience', 'nextStep'] as const;
export type WeeklyPromptKey = (typeof WEEKLY_PROMPT_KEYS)[number];
/** Questions shown at a time. */
export const WEEKLY_PROMPTS_SHOWN = 2;

/** The questions of the week holding `date`: two, the same all week, a different pair the next week (a three-week cycle). */
export function weeklyPrompts(date: LocalDate): WeeklyPromptKey[] {
  const week = Math.floor(toDayNumber(date) / 7);
  const n = WEEKLY_PROMPT_KEYS.length;
  return Array.from({ length: WEEKLY_PROMPTS_SHOWN }, (_, i) => WEEKLY_PROMPT_KEYS[(((week * WEEKLY_PROMPTS_SHOWN + i) % n) + n) % n] as WeeklyPromptKey);
}

// ── المعاتبة: «رسالة إلى نفسي» ──────────────────────────────────────────────────────────────────────────────

/**
 * On the review day, the message the user wrote in an earlier review (within the last two weeks) and has not read yet:
 * the first thing on «ورد اليوم» that day.
 */
export function selfMessageDue(data: HeartData, date: LocalDate, reviewDay: number): WeeklyReview | null {
  if (weekday(date) !== reviewDay) return null;
  const candidates = data.weekly.filter(
    (w) => w.message && !w.messageSeen && w.weekOf < date && diffDays(w.weekOf, date) <= 13,
  );
  return candidates.sort((a, b) => (a.weekOf < b.weekOf ? 1 : -1))[0] ?? null;
}

export function markMessageSeen(data: HeartData, weekOf: LocalDate): HeartData {
  return { ...data, weekly: data.weekly.map((w) => (w.weekOf === weekOf ? { ...w, messageSeen: true as const } : w)) };
}

// ── المعاقبة: «التزام شخصي» ─────────────────────────────────────────────────────────────────────────────────

export function addPledge(data: HeartData, input: Omit<Pledge, 'kept'>): HeartData {
  if (!isValidDate(input.createdOn)) throw new RangeError('Invalid createdOn');
  const text = cleanLine(input.text);
  if (input.action === 'custom' && !text) throw new RangeError('A custom pledge needs its text');
  const pledge: Pledge = { id: input.id, planId: input.planId, action: input.action, ...(text ? { text } : {}), createdOn: input.createdOn, kept: [] };
  const others = data.pledges.filter((p) => p.id !== input.id && p.planId !== input.planId);
  return { ...data, pledges: [...others, pledge].slice(-MAX_PLEDGES) };
}

export function removePledge(data: HeartData, id: string): HeartData {
  return { ...data, pledges: data.pledges.filter((p) => p.id !== id) };
}

/** «وفيت به» for the trigger of `on`. */
export function keepPledge(data: HeartData, id: string, on: LocalDate): HeartData {
  return {
    ...data,
    pledges: data.pledges.map((p) => (p.id === id && !p.kept.includes(on) ? { ...p, kept: [...p.kept, on].sort().slice(-HEART_DAYS_KEPT) } : p)),
  };
}

/**
 * The later of the most recent two asked days in a row with nothing logged, or null: days the plan does not ask are
 * passed over, both days on or after `since`, neither excused («عذر» breaks the run). Today never counts (it is still
 * open). Looks back {@link PLEDGE_LOOKBACK_DAYS} days. A paused plan has none.
 */
export function missedTwiceOn(
  store: Pick<Store, 'settings'>,
  plan: Plan,
  since: LocalDate,
  today: LocalDate,
  opts: PlanDayOptions = {},
): LocalDate | null {
  if (isPaused(plan)) return null;
  const stop = addDays(today, -PLEDGE_LOOKBACK_DAYS);
  let laterMiss: LocalDate | null = null;
  for (let d = addDays(today, -1); d > stop && d >= since; d = addDays(d, -1)) {
    if (isExcused(store, d)) {
      laterMiss = null;
      continue;
    }
    if (!planAsksOn(plan, d, opts)) continue;
    if ((plan.log[d] ?? 0) > 0) {
      laterMiss = null;
      continue;
    }
    if (laterMiss) return laterMiss;
    laterMiss = d;
  }
  return null;
}

/**
 * The day a pledge was triggered, or null ({@link missedTwiceOn} from the day the pledge was made).
 * @deprecated Round 5: pledges are gone; use {@link makeUpOffer}.
 */
export function pledgeTrigger(store: Store, pledge: Pledge, today: LocalDate, opts: PlanDayOptions = {}): LocalDate | null {
  const plan = store.plans.find((p) => p.id === pledge.planId);
  if (!plan) return null;
  return missedTwiceOn(store, plan, pledge.createdOn, today, opts);
}

/**
 * Pledges whose trigger is open (not marked «وفيت به»), with the trigger day. Off unless the setting is on.
 * @deprecated Round 5: the «التزامك» card is removed; use {@link makeUpOffer}.
 */
export function pledgesDue(store: Store, data: HeartData, today: LocalDate, opts: PlanDayOptions = {}): { pledge: Pledge; on: LocalDate }[] {
  if (!data.prefs.pledges) return [];
  const out: { pledge: Pledge; on: LocalDate }[] = [];
  for (const pledge of data.pledges) {
    const on = pledgeTrigger(store, pledge, today, opts);
    if (on && !pledge.kept.includes(on)) out.push({ pledge, on });
  }
  return out;
}

// ── «صلّحها» after two missed days: one good deed (round 5, F-08 a) ─────────────────────────────────────────────

/** What «صلّحها» offers: the trigger day, the actions to choose from, and the choice already made (if any). */
export interface MakeUpOffer {
  planId: string;
  /** The later of the two missed days. */
  on: LocalDate;
  /** The deeds in the clients' order (`pledge-deeds.ts` `PLEDGE_DEED_INFO`), then `sadaqah` and `custom`. */
  actions: readonly PledgeAction[];
  /** The deed chosen for this trigger, or null. */
  chosen: MakeUpDeed | null;
}

/** The make-up chosen for a plan's trigger day, if any. */
export function makeUpOf(data: Pick<HeartData, 'makeUps'>, planId: string, on: LocalDate): MakeUpDeed | null {
  return data.makeUps?.find((m) => m.planId === planId && m.on === on) ?? null;
}

/**
 * «أتبع السيئة الحسنة: اختر عملًا واحدًا اليوم»: due when the habit was missed two asked days in a row
 * ({@link missedTwiceOn} since the plan's first day) and the trigger day is at most `makeUpOfferDays` days ago.
 * Null otherwise, and for people's rights (`make-up.ts` `rightToGive`). With `heart`, `chosen` tells whether a deed was already picked for this trigger.
 */
export function makeUpOffer(
  store: Pick<Store, 'settings'>,
  plan: Plan,
  today: LocalDate,
  opts: PlanDayOptions & { heart?: Pick<HeartData, 'makeUps'> } = {},
): MakeUpOffer | null {
  const on = isPeopleRight(plan) ? null : missedTwiceOn(store, plan, plan.createdOn, today, opts);
  if (!on || diffDays(on, today) > methodConfig().makeUpOfferDays) return null;
  return { planId: plan.id, on, actions: PLEDGE_ACTIONS, chosen: opts.heart ? makeUpOf(opts.heart, plan.id, on) : null };
}

/** Records the deed chosen for a trigger (replacing an earlier choice for the same trigger). Throws on invalid input. */
export function chooseMakeUp(
  data: HeartData,
  input: { planId: string; on: LocalDate; date: LocalDate; action: PledgeAction; text?: string },
): HeartData {
  if (!isValidDate(input.on) || !isValidDate(input.date)) throw new RangeError('Invalid date');
  if (typeof input.planId !== 'string' || input.planId.length === 0) throw new RangeError('Invalid planId');
  if (!PLEDGE_ACTIONS.includes(input.action)) throw new RangeError('Invalid action');
  const text = cleanLine(input.text);
  if (input.action === 'custom' && !text) throw new RangeError('A custom deed needs its text');
  const item: MakeUpDeed = { planId: input.planId, on: input.on, date: input.date, action: input.action };
  if (text && (input.action === 'custom' || input.action === 'sadaqah')) item.text = text;
  const rest = (data.makeUps ?? []).filter((m) => !(m.planId === input.planId && m.on === input.on));
  return { ...data, makeUps: parseMakeUps([...rest, item]) };
}

/** «فعلته» (or undo): marks the chosen deed of a trigger done. Unknown triggers change nothing. */
export function markMakeUpDone(data: HeartData, planId: string, on: LocalDate, done = true): HeartData {
  if (!makeUpOf(data, planId, on)) return data;
  return {
    ...data,
    makeUps: (data.makeUps ?? []).map((m) => {
      if (m.planId !== planId || m.on !== on) return m;
      const next: MakeUpDeed = { ...m };
      if (done) next.done = true;
      else delete next.done;
      return next;
    }),
  };
}

// ── المجاهدة: «أقل ما يمكن» ─────────────────────────────────────────────────────────────────────────────────

/** The amount «أقل ما يمكن» adds today, or null when the minimum is already logged or is the whole amount. */
export function minimumToLog(plan: Plan, date: LocalDate): number | null {
  const done = plan.log[date] ?? 0;
  const required = requiredOn(plan, date);
  const minimum = Math.min(minimumOf(plan), required);
  // When the minimum is the whole amount the tick already does it: no second action.
  if (minimum >= required || done >= minimum) return null;
  return minimum - done;
}

/** True when the day holds at least the minimum but not the whole amount (the row says «أقل ما يمكن ✓»). */
export function minimumMet(plan: Plan, date: LocalDate): boolean {
  const done = plan.log[date] ?? 0;
  return done > 0 && done < requiredOn(plan, date) && done >= Math.min(minimumOf(plan), requiredOn(plan, date));
}

/** «أقل ما يمكن»: logs the minimum for `date` the way the streak expects (it counts). Returns the plan unchanged when nothing is left to add. */
export function logMinimum(plan: Plan, date: LocalDate, today: LocalDate, now: IsoTime = nowIso()): Plan {
  const amount = minimumToLog(plan, date);
  return amount === null ? plan : logForDay(plan, date, amount, today, now);
}

// ── المراقبة: one rotating text ──────────────────────────────────────────────────────────────────────────────

/**
 * Published Quote ids already in the reviewed YAML files (checked by a backend test): Quran 11:114 and «نعمتان مغبون
 * فيهما…» (sin-programs.yaml: `afterFall` and the `waqt-tawasul` program), «ينزل ربنا كل ليلة…» (deed-schedules.yaml,
 * the night prayer). Never an invented id; the text is always read from the API, and the line hides without it.
 */
export const MURAQABA_QUOTE_IDS: readonly string[] = [
  'dc522d5d-3652-4e08-9d60-652da8fe39f1',
  '5518a387-d429-4a90-be10-c0609f66d7c9',
  '7935e301-711b-446d-812d-475545d186a6',
];

/** One id per day, rotating; null without ids. */
export function muraqabaQuoteId(date: LocalDate, ids: readonly string[] = MURAQABA_QUOTE_IDS): string | null {
  if (ids.length === 0 || !isValidDate(date)) return null;
  return ids[toDayNumber(date) % ids.length] ?? null;
}

/** «ما أتممت؟»: habits asked on `date`, and which of them have something logged; people's rights left out of the count. */
export function daySummary(store: Store, date: LocalDate, opts: PlanDayOptions = {}): { asked: Plan[]; done: Plan[] } {
  const asked = store.plans.filter((p) => planAsksOn(p, date, opts) && !isPeopleRight(p));
  return { asked, done: asked.filter((p) => (p.log[date] ?? 0) > 0) };
}
