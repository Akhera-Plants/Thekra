/**
 * Pure reminder planner: practice-core Store + prefs → the local notifications to schedule. The policy is practice-core
 * `notificationPlan` (redesign §4.4), shared with the web push planner and the extension: habits at their slots (the
 * second only while the day is not done; one slot once «راسخة»; a periodic plan once per due day), people lists once per
 * due day, the evening nudge (opt-in), the Friday review reminder (on by default), the private moment, «مناسبة قريبة»
 * (opt-in: the evening before a coming occasion; outside the daily cap), quiet hours
 * 23:00–05:00 (the night prayer and the user's own times excepted) and at most 4 a day, then one digest.
 * No React Native imports, so it runs in Jest; notifications.ts turns the list into expo-notifications calls.
 *
 * - The sin program reminder's title is ALWAYS {@link SIN_REMINDER_TITLE} and its body a fixed generic text. Neither
 *   the sin nor anything the user wrote ever reaches a notification (roadmap §0.2), and the id carries no slug.
 * - People lists: the title is always generic; names appear in the body only when the user turned that on.
 * - iOS keeps a limited number of pending local notifications (commonly 64), so the list is cut to the
 *   soonest {@link MAX_PENDING}; the app re-plans on every change and every foreground.
 */

import {
  isCustomPeriodic,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_REVIEW_DAY,
  isPlanDueOn,
  formatPlanAmount,
  notificationPlan,
  prayerLookup,
  NOTIFY_TEXTS,
  NOTIFICATION_KINDS,
  FARD_LABELS,
  copyWords,
  kindEnabled,
  isTimeless,
  requiredOnDay,
  type NotificationCopy,
  type LocalDate,
  type LocalTime,
  type NotificationPrefs,
  type Plan,
  type PlanUnit,
  type Rule,
  type Store,
  type AgendaOccasion,
} from '@thekra/practice-core';
import { pick, type CatalogHabit, type UiLocale } from './catalog-types';
import type { PracticePrefs } from './prefs';

/** The only title a sin-program reminder or a slips habit's reminder may carry, in every language (roadmap §0.2). */
export const SIN_REMINDER_TITLE = 'تذكرة من ذكرى';
/** `data.source` of every notification this feature schedules (used to cancel only ours). */
export const REMINDER_SOURCE = 'thekra-practice';
export const REMINDER_DAYS = 14;
export const MAX_PENDING = 60;

export type ReminderKind = 'habit' | 'kinship' | 'sin' | 'evening' | 'friday' | 'occasion' | 'strategy' | 'intention' | 'fardEarly' | 'digest' | 'unlogged';

/** Where a tapped «مناسبة قريبة» opens: the «سجلّي» calendar with its occasion marks (F-17). */
export const OCCASION_ROUTE = '/habits?tab=record';

export interface PlannedReminder {
  id: string;
  kind: ReminderKind;
  date: LocalDate;
  time: LocalTime;
  title: string;
  body: string;
  /** expo-router path opened when the notification is tapped. */
  route: string;
}

export interface ReminderTexts {
  /** e.g. «المطلوب اليوم: 2 دقيقة» from the formatted amount. */
  habitBody: (amountLabel: string) => string;
  kinshipTitle: string;
  kinshipBodyGeneric: (count: number) => string;
  kinshipBodyNames: (names: string) => string;
  /** Generic text; it is never given the sin or the user's notes. */
  sinBody: string;
  /** Owner 2026-12-20, «سلامة القلب»: the private reminder's body on even days of the month. Names no sin either. */
  sinHeartBody: string;
  /** «منهجية الزلّات»: a habit of leaving a sin asks its count of the day, not an amount. */
  slipsBody: string;
  /** Unit words used when the catalog is not available. */
  unitFallback: Partial<Record<PlanUnit, string>>;
  /** Separator between names («، » / «, »). */
  listSeparator: string;
  /** The policy's own words (practice-core `NOTIFY_TEXTS`, mirrored in the app's i18n). */
  wirdTitle: string;
  eveningBody: string;
  fridayTitle: string;
  fridayBody: string;
  digestBody: (count: number) => string;
}

export interface ReminderInput {
  store: Store;
  prefs: PracticePrefs;
  habits: readonly CatalogHabit[];
  today: LocalDate;
  /** Current local time; today's slots at or before it are skipped. */
  now: LocalTime;
  locale: UiLocale;
  texts: ReminderTexts;
  days?: number;
  limit?: number;
  /** The weekly review's day, 0 = Sunday … 6 = Saturday: the synced setting (practice-core `reviewDayOf`). */
  reviewDay?: number;
  /** True when that review day's review is saved, or the weekly review is off (no reminder). */
  reviewDoneOn?: (day: LocalDate) => boolean;
  /** The catalog's occasions (`GET /v1/practice/catalog` `occasions`), for «مناسبة قريبة». Absent: none. */
  occasions?: readonly AgendaOccasion[];
  /** True when that day's «نية اليوم» is already made (no reminder). */
  intentionDoneOn?: (day: LocalDate) => boolean;
  /** The words approved at «مراجعة التنبيهات» and the kinds stopped there (`GET /notification-texts`). */
  copy?: NotificationCopy;
}

/** Where a tapped weekly strategy opens: «استراتيجيات العادات». */
export const STRATEGY_ROUTE = '/practice/strategies';
/** Where a tapped «نية اليوم» opens: «عاداتي › محاسبة النفس». */
export const INTENTION_ROUTE = '/habits?tab=review';
/** Where the weekly review opens (its reminder, the home's invitation): «محاسبة النفس» on its «الأسبوع» part. */
export const WEEKLY_REVIEW_ROUTE = '/habits?tab=review&part=week';
/** Where a tapped «أول وقتها» opens: «عاداتي › فرائضي», where the prayers are marked. */
export const FARD_EARLY_ROUTE = '/habits?tab=prayers';

/** The catalog habit of a plan (`habitKey`; plans from tests or old data may carry the key as their id). */
export function habitFor(plan: Pick<Plan, 'id' | 'habitKey'>, habits: readonly CatalogHabit[]): CatalogHabit | undefined {
  const key = plan.habitKey ?? plan.id;
  return habits.find((h) => h.key === key);
}

/** A periodic act (the member's own, or a catalog one), not a daily habit. */
export function isPeriodicPlan(plan: Pick<Plan, 'id' | 'habitKey'>, habits: readonly CatalogHabit[]): boolean {
  return isCustomPeriodic(plan) || habitFor(plan, habits)?.kind === 'periodic';
}

/** The reminder rule of a plan: its own `rule` (synced), else the catalog default, else daily. */
export function planRule(plan: Pick<Plan, 'id' | 'habitKey' | 'rule'>, habits: readonly CatalogHabit[]): Rule {
  return plan.rule ?? habitFor(plan, habits)?.defaultRule ?? { kind: 'daily' };
}

/**
 * True when the habit is asked for on `date`: the plan's rule, else the catalog default, else daily (practice-core
 * `isPlanDueOn`; a rule this runtime cannot evaluate counts as due). The today list and the reminders both use it.
 */
export function planDueOn(
  plan: Plan,
  habits: readonly CatalogHabit[],
  date: LocalDate,
  hijriOffset: number,
): boolean {
  return isPlanDueOn(plan, date, habitFor(plan, habits)?.defaultRule, { hijriOffset });
}

/** «2 دقيقة», «صدقة», «3 × صدقة», «4 ركعات», "33 times". Western digits. */
export function formatAmount(
  amount: number,
  unit: PlanUnit,
  habit: CatalogHabit | undefined,
  locale: UiLocale,
  /** A habit of slips («منهجية الزلّات») has no unit word of its own: its count shows alone. */
  unitFallback: Partial<Record<PlanUnit, string>>,
): string {
  const label = habit ? pick(habit, 'unitLabel', locale) : (unitFallback[unit] ?? '');
  return formatPlanAmount(amount, unit, label, locale, habit?.rakah);
}

/**
 * The policy's switches from the app prefs (practice-core `NotificationPrefs`); the weekly review's day is the synced
 * setting (practice-core `reviewDayOf`).
 */
export function notificationPrefsOf(prefs: PracticePrefs, reviewDay: number = DEFAULT_REVIEW_DAY): NotificationPrefs {
  return {
    habits: prefs.habitReminders,
    periodic: prefs.kinshipReminders,
    periodicTime: prefs.kinshipTime,
    eveningNudge: prefs.eveningNudge,
    eveningTime: prefs.eveningTime,
    unloggedReminder: prefs.unloggedReminder,
    fridayReview: prefs.fridayReminder,
    fridayTime: prefs.fridayTime,
    reviewDay,
    privateMoment: prefs.sinReminders,
    privateTime: prefs.sinReminderTime,
    occasions: prefs.occasionReminders,
    occasionTime: prefs.occasionTime,
    // Round 6 (C-19): the weekly strategy, «نية اليوم», and one switch per habit / periodic plan / periodic act.
    strategies: prefs.weeklyStrategies ?? [],
    strategyTime: prefs.strategyTime ?? DEFAULT_NOTIFICATION_PREFS.strategyTime,
    strategyDay: prefs.strategyDay ?? DEFAULT_NOTIFICATION_PREFS.strategyDay,
    intentionReminder: prefs.intentionReminder ?? DEFAULT_NOTIFICATION_PREFS.intentionReminder,
    intentionTime: prefs.intentionTime ?? DEFAULT_NOTIFICATION_PREFS.intentionTime,
    fardEarly: prefs.fardEarly ?? DEFAULT_NOTIFICATION_PREFS.fardEarly,
    mutedPlans: prefs.mutedPlans ?? [],
    mutedActs: prefs.mutedActs ?? [],
  };
}

/** Everything to schedule under practice-core `notificationPlan`, soonest first, at most `limit` entries. */
export function planReminders(input: ReminderInput): PlannedReminder[] {
  const { store, habits, today, now, locale, texts, prefs } = input;
  const days = input.days ?? REMINDER_DAYS;
  const limit = input.limit ?? MAX_PENDING;
  if (days <= 0) return [];
  const entries = notificationPlan({
    store,
    prefs: notificationPrefsOf(prefs, input.reviewDay),
    today,
    now,
    days,
    dayOptions: { hijriOffset: store.settings.hijriOffset, defaultRuleOf: (plan) => habitFor(plan, habits)?.defaultRule },
    defaultSlotsOf: (plan) => habitFor(plan, habits)?.defaultSlots,
    habitOf: (plan) => habitFor(plan, habits),
    // Prayer anchors («بعد الفجر»…) from the 30-day AlAdhan cache; default times when unset or not cached.
    prayerTimesOn: prayerLookup(prefs.prayerCache, prefs.prayer),
    reviewDoneOn: input.reviewDoneOn,
    intentionDoneOn: input.intentionDoneOn,
    occasions: input.occasions,
    kinds: NOTIFICATION_KINDS.filter((kind) => kindEnabled(input.copy, kind)),
  });
  // The approved words of an entry (its key picks among several); a field left out keeps the app's own words.
  const approved = (e: (typeof entries)[number], vars: Record<string, string> = {}) => copyWords(input.copy, e.kind, e.key, locale, vars);
  const occasionTitles = new Map((input.occasions ?? []).map((o) => [o.key, locale === 'en' ? o.titleEn || o.titleAr : o.titleAr]));
  const plans = new Map(store.plans.map((p) => [p.id, p]));
  const names = new Map(store.relatives.map((r) => [r.id, r.name]));
  const out: PlannedReminder[] = [];
  for (const e of entries) {
    const base = { date: e.date, time: e.time };
    if (e.kind === 'habit') {
      const plan = plans.get(e.planId ?? '');
      if (!plan) continue;
      const habit = habitFor(plan, habits);
      // Round 6 «حال يومي»: a hard day asks the minimum, as the today list does.
      const amount = formatAmount(requiredOnDay(store, plan, e.date), plan.unit, habit, locale, texts.unitFallback);
      out.push({
        ...base,
        id: `${REMINDER_SOURCE}:${e.key}`,
        kind: 'habit',
        // A slips habit's title is the generic one: the lock screen never names the virtue or its sin.
        title: plan.unit === 'slips' ? SIN_REMINDER_TITLE : habit ? pick(habit, 'title', locale) : plan.title,
        // A slips habit and one with no time (reminded in the evening) ask for the day, not «المطلوب اليوم».
        body: plan.unit === 'slips' || (habit?.track !== undefined && isTimeless(habit)) ? texts.slipsBody : (approved(e, { amount }).body ?? texts.habitBody(amount)),
        route: `/practice/plan/${plan.id}`,
      });
    } else if (e.kind === 'periodic') {
      const ids = e.relativeIds ?? [];
      out.push({
        ...base,
        id: `${REMINDER_SOURCE}:kinship:${e.date}`,
        kind: 'kinship',
        title: approved(e).title ?? texts.kinshipTitle,
        body: prefs.kinshipShowNames
          ? texts.kinshipBodyNames(ids.map((id) => names.get(id) ?? '').filter(Boolean).join(texts.listSeparator))
          : texts.kinshipBodyGeneric(e.count ?? ids.length),
        route: '/practice/kinship',
      });
    } else if (e.kind === 'private') {
      const builtIn = Number(e.date.slice(8, 10)) % 2 === 0 ? texts.sinHeartBody : texts.sinBody;
      out.push({ ...base, id: `${REMINDER_SOURCE}:private:${e.date}`, kind: 'sin', title: SIN_REMINDER_TITLE, body: approved(e).body ?? builtIn, route: '/practice/sin-program' });
    } else if (e.kind === 'evening') {
      const words = approved(e);
      out.push({ ...base, id: `${REMINDER_SOURCE}:${e.key}`, kind: 'evening', title: words.title ?? texts.wirdTitle, body: words.body ?? texts.eveningBody, route: '/habits' });
    } else if (e.kind === 'unlogged') {
      const words = NOTIFY_TEXTS[locale];
      const own = approved(e);
      out.push({ ...base, id: `${REMINDER_SOURCE}:${e.key}`, kind: 'unlogged', title: own.title ?? words.unloggedTitle, body: own.body ?? words.unloggedBody, route: '/habits' });
    } else if (e.kind === 'friday') {
      const words = approved(e);
      out.push({
        ...base,
        id: `${REMINDER_SOURCE}:${e.key}`,
        kind: 'friday',
        title: words.title ?? texts.fridayTitle,
        body: words.body ?? texts.fridayBody,
        route: WEEKLY_REVIEW_ROUTE,
      });
    } else if (e.kind === 'occasion') {
      // «مناسبة قريبة»: the policy's shared words (practice-core NOTIFY_TEXTS) and the occasion's public catalog title.
      const title = occasionTitles.get(e.occasions?.[0] ?? '');
      if (!title) continue;
      const words = NOTIFY_TEXTS[locale];
      const own = approved(e, { title });
      out.push({ ...base, id: `${REMINDER_SOURCE}:${e.key}`, kind: 'occasion', title: own.title ?? words.occasionTitle, body: own.body ?? words.occasionBody(title), route: OCCASION_ROUTE });
    } else if (e.kind === 'strategy') {
      // The policy's shared words (practice-core NOTIFY_TEXTS): «استراتيجية الأسبوع» and the strategy's title.
      const words = NOTIFY_TEXTS[locale];
      const body = words.strategyBody(e.strategy ?? '');
      if (!body) continue;
      out.push({ ...base, id: `${REMINDER_SOURCE}:${e.key}`, kind: 'strategy', title: approved(e).title ?? words.strategyTitle, body, route: STRATEGY_ROUTE });
    } else if (e.kind === 'intention') {
      const words = NOTIFY_TEXTS[locale];
      const own = approved(e);
      out.push({ ...base, id: `${REMINDER_SOURCE}:${e.key}`, kind: 'intention', title: own.title ?? words.intentionTitle, body: own.body ?? words.intentionBody, route: INTENTION_ROUTE });
    } else if (e.kind === 'fardEarly' && e.prayer) {
      const words = NOTIFY_TEXTS[locale];
      const own = approved(e, { prayer: FARD_LABELS[locale].prayers[e.prayer] });
      out.push({
        ...base,
        id: `${REMINDER_SOURCE}:${e.key}`,
        kind: 'fardEarly',
        title: own.title ?? words.fardEarlyTitle(e.prayer),
        body: own.body ?? words.fardEarlyBody(e.prayer),
        route: FARD_EARLY_ROUTE,
      });
    } else if (e.kind === 'digest') {
      out.push({ ...base, id: `${REMINDER_SOURCE}:${e.key}`, kind: 'digest', title: approved(e).title ?? texts.wirdTitle, body: texts.digestBody(e.count ?? 1), route: '/habits' });
    }
  }
  return out.slice(0, limit);
}

/** How many of `planned` ring on `day` (the honest status line of «التنبيهات», F-29 a). */
export function remindersOn(planned: readonly Pick<PlannedReminder, 'date'>[], day: LocalDate): number {
  return planned.filter((r) => r.date === day).length;
}

/** True when at least one reminder switch is on (otherwise the page says they are all off). */
export function anyReminderOn(
  prefs: Pick<PracticePrefs, 'habitReminders' | 'kinshipReminders' | 'eveningNudge' | 'unloggedReminder' | 'fridayReminder' | 'sinReminders' | 'occasionReminders'> &
    Partial<Pick<PracticePrefs, 'intentionReminder' | 'weeklyStrategies'>>,
): boolean {
  return (
    prefs.habitReminders ||
    prefs.kinshipReminders ||
    prefs.eveningNudge ||
    prefs.unloggedReminder ||
    prefs.fridayReminder ||
    prefs.sinReminders ||
    prefs.occasionReminders ||
    Boolean(prefs.intentionReminder) ||
    (prefs.weeklyStrategies?.length ?? 0) > 0
  );
}
