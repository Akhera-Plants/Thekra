/**
 * Pure models of «عاداتي» (owner round 5, §1 IA; docs/plan/2026-11-07-owner-round-5.md; the round-6 tabs are in
 * hub-view.ts): the one heart card of «ورد اليوم» (F-06 / F-35 / A-01: one line and an action that opens a
 * sheet), the state of «صلّحها» (F-08 a: one good deed after two missed days), the weekly occasions as one row
 * (A-28 a), the weakest habits of a weekly review (A-12 a), the last review day, and the
 * two optional questions of «أضف» saved as the plan's loop (F-13 a). Kept apart from the screens so a test can hold
 * every choice.
 */

import {
  addDays,
  ANCHOR_LABELS,
  defaultMakeUpRule,
  isPrayerAnchor,
  isSlipsPlan,
  markMadeUp,
  reviewHabits,
  weekday,
  type AgendaOccasion,
  type HabitLoop,
  type HeartSlot,
  type IsoTime,
  type LocalDate,
  type MakeUpOffer,
  type MakeUpOffered,
  type MakeUpRule,
  type Plan,
  type PrayerAnchor,
  type Rule,
  type Store,
  type WeeklyReview,
} from '@thekra/practice-core';
import { pick, SIN_RETURN_VERSE, type CatalogHabit, type PracticeCatalog, type UiLocale } from './catalog-types';
import { habitFor, isPeriodicPlan } from './reminders';

// ── The tabs of «عاداتي» ────────────────────────────────────────────────────────────────────────────────────────

/** Round 6: five tabs «اليوم · العادات · الأعمال الدورية · محاسبة النفس · سجلّي» (hub-view.ts; `?tab=wird` still opens «اليوم»). */
export { HABITS_TABS, parseHabitsTab, type HabitsTab } from './hub-view';

// ── The heart card ──────────────────────────────────────────────────────────────────────────────────────────────

/** What the sheet of the heart card holds. */
export type HeartSheet = 'intention-offer' | 'intention' | 'evening' | 'weekly' | 'usual-deed';

export interface HeartCardView {
  /** i18n key of the card's one line. */
  lineKey: string;
  /** i18n key of the action on the line, or null (a line that only tells: the intention already made). */
  actionKey: string | null;
  sheet: HeartSheet | null;
}

/**
 * The card for practice-core `heartSlot`'s answer (null: no card). One line each; the action opens the sheet with the
 * form, so the habits stay at the top of the page (A-01 a).
 */
export function heartCardView(slot: HeartSlot | null): HeartCardView | null {
  if (!slot) return null;
  switch (slot.kind) {
    case 'intention':
      if (slot.state === 'offer') return { lineKey: 'habitsTab.heart.offerLine', actionKey: 'habitsTab.heart.start', sheet: 'intention-offer' };
      if (slot.state === 'card') return { lineKey: 'habitsTab.heart.intentionLine', actionKey: 'habitsTab.heart.start', sheet: 'intention' };
      return { lineKey: 'habitsTab.heart.intentionMade', actionKey: null, sheet: null };
    case 'evening':
      return { lineKey: 'habitsTab.heart.eveningLine', actionKey: 'habitsTab.heart.start', sheet: 'evening' };
    case 'weekly':
      return { lineKey: 'habitsTab.heart.weeklyLine', actionKey: 'habitsTab.heart.start', sheet: 'weekly' };
    case 'usual-deed':
      return {
        lineKey: 'habitsTab.heart.usualExcused',
        actionKey: 'habitsTab.heart.read',
        sheet: 'usual-deed',
      };
  }
}

// ── «صلّحها» ──────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * What «صلّحها» shows for one habit:
 * - `none`: nothing to mend (no button on the row);
 * - `steps`: missed yesterday only: the steps («لا تفوّتها مرتين», «ما فاتك» when its rule still offers something, «خفّف المقدار»);
 * - `offer`: missed two asked days in a row (practice-core `makeUpOffer`): «أتبع السيئة الحسنة: اختر عملًا واحدًا
 *   اليوم» with the deeds, then the steps;
 * - `chosen`: a deed was chosen for this run of misses and is not done yet: the deed and «فعلته»;
 * - `done`: the chosen deed was done: no button on the row any more.
 */
export type MendState = 'none' | 'steps' | 'offer' | 'chosen' | 'done';

export function mendState(args: { offer: MakeUpOffer | null; missedYesterday: boolean; doneToday: number; paused: boolean }): MendState {
  if (args.paused) return 'none';
  if (args.offer) {
    if (args.offer.chosen?.done) return 'done';
    if (args.offer.chosen) return 'chosen';
    return 'offer';
  }
  return args.missedYesterday && args.doneToday <= 0 ? 'steps' : 'none';
}

/** The row carries «صلّحها» in these states. */
export function showsMend(state: MendState): boolean {
  return state === 'steps' || state === 'offer' || state === 'chosen';
}

// ── «عوّضها» ──────────────────────────────────────────────────────────────────────────────────────────────────

/** What becomes of a missed day of a habit, with the line and the texts beside it. */
export interface HabitMakeUpView {
  rule: MakeUpRule;
  line: string;
  /** Public Quote ids. */
  evidence: readonly string[];
}

/**
 * The habit's own rule in the catalog; else, for a habit of leaving a sin, the return after a sin with its verse; else the
 * default of a habit the member wrote. Null while none is served.
 */
export function habitMakeUpView(plan: Plan, catalog: Pick<PracticeCatalog, 'habits' | 'customMakeUp' | 'sinReturns'>, locale: UiLocale): HabitMakeUpView | null {
  const own = habitFor(plan, catalog.habits)?.makeup;
  if (own) return { rule: own, line: pick(own, 'line', locale), evidence: own.evidence };
  if (isSlipsPlan(plan)) {
    const returns = catalog.sinReturns;
    return returns ? { rule: { kind: 'substitute', substitutes: returns.choices }, line: pick(returns, 'line', locale), evidence: [SIN_RETURN_VERSE] } : null;
  }
  const written = catalog.customMakeUp?.[isPeriodicPlan(plan, catalog.habits) ? 'periodic' : 'habit'];
  return written ? { rule: defaultMakeUpRule(plan), line: pick(written, 'line', locale), evidence: [] } : null;
}

/**
 * The day the act of a missed day is entered on: today while its time is open, else the latest day of its window, for an
 * act already done then. practice-core refuses a fast on a day not fasted and one that already counts, so the day before is
 * tried. Null: it cannot be entered.
 */
export function makeUpEntryDay(store: Pick<Store, 'settings' | 'plans'>, plan: Plan, offered: Extract<MakeUpOffered, { kind: 'later' }>, today: LocalDate): LocalDate | null {
  const { window, isOpen, date } = offered;
  const last = isOpen || window.lastDay > today ? today : window.lastDay;
  const first = isOpen ? today : window.from.date;
  for (let on = last; on >= first; on = addDays(on, -1)) {
    try {
      markMadeUp(store, plan, date, { on, today });
      return on;
    } catch {
      // This day does not take the act.
    }
  }
  return null;
}

/** The catalog habits behind the proposed keys, in order; a key the catalog does not hold is left out. */
export function proposedDeeds(keys: readonly string[], habits: readonly CatalogHabit[]): CatalogHabit[] {
  return keys.flatMap((key) => habits.find((h) => h.key === key) ?? []);
}

// ── Occasions ─────────────────────────────────────────────────────────────────────────────────────────────────

/** A weekly rule (Mondays and Thursdays, Friday): one row «كل …» instead of a mark every week (A-28 a). */
export function isWeeklyRule(rule: Rule): boolean {
  return rule.kind === 'weekdays' || rule.kind === 'daily';
}

/** «كل اثنين وخميس» / «Every Monday and Thursday», from the weekday names («الاثنين» → «اثنين»). */
export function weeklyLabel(days: readonly number[], lang: 'ar' | 'en', dayName: (day: number) => string): string {
  const names = [...days].sort((a, b) => a - b).map((d) => {
    const name = dayName(d);
    return lang === 'ar' ? name.replace(/^ال/, '') : name;
  });
  if (lang === 'ar') return `كل ${names.join(' و')}`;
  const list = names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `Every ${list}`;
}

/** The weekly occasions and the others (marked on the calendar), in catalog order. */
export function splitOccasions<O extends Pick<AgendaOccasion, 'rule'>>(occasions: readonly O[]): { weekly: O[]; other: O[] } {
  return {
    weekly: occasions.filter((o) => isWeeklyRule(o.rule)),
    other: occasions.filter((o) => !isWeeklyRule(o.rule)),
  };
}

// ── المحاسبة ───────────────────────────────────────────────────────────────────────────────────────────────────

/** The latest review day on or before `today` (0 = Sunday … 6 = Saturday): the week «ابدأ الآن» reviews. */
export function lastReviewDay(today: LocalDate, reviewDay: number): LocalDate {
  return addDays(today, -((weekday(today) - reviewDay + 7) % 7));
}

/** A review's habits, weakest first (A-12 a: one line each with «فاتك n»); the steady ones after, missed 0. */
export function reviewLines(review: Pick<WeeklyReview, 'steady' | 'weak'>, plans: readonly Plan[]): { planId: string; title: string; missed: number }[] {
  const habits = reviewHabits(review, plans);
  const weak = [...habits.weak].sort((a, b) => b.missed - a.missed);
  return [...weak, ...habits.steady.map((s) => ({ ...s, missed: 0 }))];
}

/** How many lines a review shows before «المزيد» (A-12 a: the weakest two). */
export const REVIEW_LINES_SHOWN = 2;

// ── «أضف»: the two optional questions (F-13 a) ────────────────────────────────────────────────────────────────

export interface LoopAnswers {
  /** «بعد ماذا ستفعلها؟» */
  after: string;
  /** «إذا منعك شيء، فماذا تفعل؟» */
  ifBlocked: string;
}

/**
 * The plan's loop from the two answers, or null when both are empty (the questions are optional). The routine is the
 * habit itself; the answers are the cue and the «if … then» plan.
 */
export function loopFromAnswers(answers: LoopAnswers, habitTitle: string, id: string, now: IsoTime): HabitLoop | null {
  const after = answers.after.replace(/\s+/g, ' ').trim().slice(0, 300);
  const ifBlocked = answers.ifBlocked.replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!after && !ifBlocked) return null;
  const loop: HabitLoop = { id, cue: after, craving: '', routine: habitTitle.trim().slice(0, 300) || '—', reward: '', updatedAt: now };
  if (ifBlocked) loop.ifThen = ifBlocked;
  return loop;
}

/** The answers saved on a plan (its first loop), for the habit page; empty strings when none. */
export function answersOf(loops: readonly HabitLoop[] | undefined): LoopAnswers {
  const first = loops?.[0];
  return { after: first?.cue ?? '', ifBlocked: first?.ifThen ?? '' };
}

// ── «أضف»: the steps ───────────────────────────────────────────────────────────────────────────────────────────

/** «العادة · الوقت · القدر · يوم صعب · المراجعة», one question a step (reports/القضاء ونماذج الإضافة.md). */
export type AddStep = 'what' | 'time' | 'amount' | 'hardDay' | 'review';

const ADD_STEPS: readonly AddStep[] = ['what', 'time', 'amount', 'hardDay', 'review'];

/**
 * The steps of «أضف». A periodic act has no «يوم صعب» (it is a reminder, not a commitment), and a habit with nothing to
 * ask in «القدر» (`amountAsks` false: one start for everyone, no lower amount, no time of its own) skips it (owner
 * round 8, W4). A catalog habit with no time at all (`timeless`: الصدق، الابتسامة) asks neither «الوقت» nor «يوم صعب»
 * and is created from the review (owner notes on #56, item 5).
 */
export function addSteps(periodic: boolean, amountAsks = true, timeless = false): AddStep[] {
  return ADD_STEPS.filter(
    (s) => (s !== 'time' || !timeless) && (s !== 'hardDay' || (!periodic && !timeless)) && (s !== 'amount' || amountAsks),
  );
}

/** The «بعد ماذا» of the habit's loop: the first prayer the member chose in «الوقت» («بعد الفجر»), or ''. */
export function cueFromSlots(slots: readonly string[], lang: 'ar' | 'en'): string {
  const anchor = slots.find((s): s is PrayerAnchor => isPrayerAnchor(s));
  return anchor ? ANCHOR_LABELS[lang][anchor] : '';
}

/** The tappable plans of «يوم صعب» (`habitsHub.add.hardDay.plans.<key>`), each fills «إذا منعك شيء». */
export const HARD_DAY_PLANS = ['minimum', 'later'] as const;

// ── Days of a habit (A-13 a) ─────────────────────────────────────────────────────────────────────────────────

/**
 * practice-core `validatePlan` accepts 2–7 days a week only. One picked day («قيام ليلة الجمعة», a single weekday in the
 * add steps or the edit sheet) used to give 1 and threw «Invalid plan» (a blank screen). Until the core accepts 1, the
 * count is held at 2; the rule keeps the one day the user picked, so reminders and «ليست مطلوبة اليوم» are right.
 */
export const MIN_ACTIVE_DAYS = 1;

/** A-13 a: the user picks the days only; the count per week follows them (at least {@link MIN_ACTIVE_DAYS}). */
export function activeDaysFrom(weekdays: readonly number[] | null, fallback: number): number {
  if (!weekdays) return fallback;
  return Math.max(MIN_ACTIVE_DAYS, Math.min(7, new Set(weekdays).size));
}
