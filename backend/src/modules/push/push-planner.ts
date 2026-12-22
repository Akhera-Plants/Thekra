import { createHash } from 'node:crypto';
import {
  AFTER_PRAYER_MINUTES,
  DEFAULT_NOTIFICATION_PREFS,
  isTimeless,
  shiftTime,
  diffDays,
  formatPlanAmount,
  notificationPlan,
  NOTIFY_TEXTS,
  FARD_LABELS,
  copyWords,
  kindEnabled,
  requiredOnDay,
  reviewDayOf,
  type NotificationCopy,
  type NotificationKind,
  type NotificationPrefs,
  type Plan,
  type PrayerAnchor,
  type PrayerTimes,
  type PlanUnit,
  type Store,
} from '@thekra/practice-core';
import type { Habit, Occasion } from '../practice/practice-catalog.js';
import { zonedParts, zonedToUtc } from './zoned-time.js';

/**
 * Pure web-push planner: a user's synced practice data → the reminders one browser should receive in the next
 * {@link PUSH_WINDOW_HOURS}. The policy is practice-core `notificationPlan` (redesign §4.4), the same one the app's local
 * notifications and the extension's alarms use:
 *
 * - Habits at their slots (`reminderSlots`: none while paused, one once «راسخة»; a periodic plan once per due day); the
 *   body is the amount asked that day with its «حال يومي» (`requiredOnDay`: the minimum on a hard day). Today's slots drop once the day is logged (a sync re-plans).
 * - People lists (صلة الرحم…): one generic reminder per due day, a count and never a name (the text passes through the
 *   scheduler, docs/plan/2026-10-web-push.md §4).
 * - Evening nudge (opt-in) and the Friday review reminder (on by default), with the browser's own switches
 *   (`PushSubscription.prefs`, sent by the web app with the subscription).
 * - «مناسبة قريبة» (round 5, opt-in): the day before a non-weekly occasion of the practice catalog (the same
 *   deed-schedules.yaml the clients read through `GET /v1/practice/catalog`), at the browser's chosen time; it opens the
 *   occasion's good-deed page.
 * - Round 6 (C-19): the weekly strategy reminder is back (the chosen strategies, one a week, on the browser's chosen day
 *   and time; it opens «استراتيجيات العادات»), the «نية اليوم» reminder (opt-in; the server cannot see whether the day's
 *   intention is made, since it is device-local, so it rings on every day with a live habit), and per-habit /
 *   per-act switches (`mutedPlans`, `mutedActs`). People lists are «صلة الرحم والأحباب», inside «الأعمال الدورية».
 * - Quiet hours 23:00–05:00 (the night prayer and the user's own times excepted), at most 4 a day and then one digest.
 * - The sin program is never here: the server cannot read it.
 * - Prayer anchors («بعد الفجر»…): the server never calls AlAdhan. The browser resolves the anchors from its own 30-day
 *   cache and sends the times of the next days with its prefs (`anchorTimes`); a day without them uses the default
 *   prayer times (practice-core `DEFAULT_ANCHOR_TIMES`).
 */

/** Long enough to outlast one missed daily refill (Vercel Hobby cron fires once a day, ±59 min). */
export const PUSH_WINDOW_HOURS = 48;
/** Per browser and window; keeps one account well inside the scheduler's free daily quota. */
export const MAX_PUSH_PER_WINDOW = 40;

export type PushLocale = 'ar' | 'en';

export interface PlannedPush {
  /**
   * `habit:<planId>:<date>:<time>`, `kinship:<date>`, `evening:<date>`, `friday:<date>`, `occasion:<date>`,
   * `strategy:<date>`, `intention:<date>`, `fardEarly:<date>:<prayer>` or `digest:<date>`: what the reminder is for,
   * stable across re-plans.
   */
  key: string;
  fireAt: Date;
  title: string;
  body: string;
  /** Site path opened when the notification is clicked. */
  url: string;
  /** Notification tag: a newer reminder for the same thing replaces the older one on screen. */
  tag: string;
  /** Changes when anything the user would see changes. */
  digest: string;
}

/** The one title of a slips habit's reminder, in every language (like the sin program's, roadmap §0.2). */
export const SLIPS_TITLE = 'تذكرة من ذكرى';

/** «أحد أقاربك», «اثنين من أقاربك», «5 من أقاربك» (the object of «مع»). */
function arabicPeople(n: number, people: string): string {
  if (n === 1) return `أحد ${people}`;
  if (n === 2) return `اثنين من ${people}`;
  return `${n} من ${people}`;
}

export const TEXTS = {
  ar: {
    habitBody: (amount: string) => `المطلوب اليوم: ${amount}`,
    /** A habit of leaving a sin («منهجية الزلّات»): asked once at the end of the day; the lock screen names no slip. */
    slipsBody: 'سجّل يومك فيها قبل أن تنام',
    /** The title of a slips habit's reminder: generic, so the lock screen never names the virtue or its sin. */
    slipsTitle: SLIPS_TITLE,
    kinshipTitle: 'صلة الرحم والأحباب',
    kinshipBody: (n: number) => `حان وقت التواصل مع ${arabicPeople(n, 'أقاربك')}`,
    peopleTitle: 'صلة الرحم والأحباب',
    peopleBody: (n: number) => `حان وقت التواصل مع ${arabicPeople(n, 'أحبابك')}`,
    units: { minutes: 'دقيقة', count: 'مرة', times: 'مرة', slips: 'مرة' } as Record<PlanUnit, string>,
  },
  en: {
    habitBody: (amount: string) => `Today: ${amount}`,
    slipsBody: 'Note your day in it before you sleep',
    slipsTitle: SLIPS_TITLE,
    kinshipTitle: 'Ties of kinship and loved ones',
    kinshipBody: (n: number) => `Time to get in touch with ${n} of your relatives`,
    peopleTitle: 'Ties of kinship and loved ones',
    peopleBody: (n: number) => `Time to get in touch with ${n} of your loved ones`,
    units: { minutes: 'minutes', count: 'times', times: 'times', slips: 'times' } as Record<PlanUnit, string>,
  },
} as const;

export interface PushPlanInput {
  store: Store;
  habits: readonly Habit[];
  /** The catalog's occasions, for «مناسبة قريبة» (default none). */
  occasions?: readonly Occasion[];
  timeZone: string;
  locale: PushLocale;
  now: Date;
  /** The browser's switches of «التنبيهات» (default: practice-core defaults). */
  prefs?: NotificationPrefs;
  /** Anchor times resolved by the browser, per local date (practice-core `resolvedAnchorTimes`). */
  anchorTimes?: Record<string, Record<PrayerAnchor, string>>;
  windowHours?: number;
  limit?: number;
  /** The words approved at «مراجعة التنبيهات» and the kinds stopped there (none: the built-in words, every kind on). */
  copy?: NotificationCopy;
}

/** The kinds the web push plans (the private moment never leaves the device). */
const PUSH_KINDS: readonly NotificationKind[] = ['habit', 'periodic', 'evening', 'friday', 'occasion', 'strategy', 'intention', 'fardEarly', 'digest', 'unlogged'];

function habitFor(plan: Pick<Plan, 'id' | 'habitKey'>, habits: readonly Habit[]): Habit | undefined {
  const key = plan.habitKey ?? plan.id;
  return habits.find((h) => h.key === key);
}

function formatAmount(amount: number, unit: PlanUnit, habit: Habit | undefined, locale: PushLocale): string {
  const label = habit ? (locale === 'ar' ? habit.unitLabelAr : habit.unitLabelEn) : TEXTS[locale].units[unit];
  return formatPlanAmount(amount, unit, label, locale, habit?.rakah);
}

function digestOf(item: Omit<PlannedPush, 'digest'>): string {
  const content = JSON.stringify([item.fireAt.toISOString(), item.title, item.body, item.url, item.tag]);
  return createHash('sha256').update(content).digest('hex').slice(0, 16);
}

/**
 * A site path in the user's language. The site serves Arabic without a prefix and English under /en
 * (next-intl `localePrefix: 'as-needed'`): `/ar/…` would only redirect, and the service worker would not find the
 * open tab on the same page.
 */
export function sitePath(locale: 'ar' | 'en', path: string): string {
  return locale === 'en' ? `/en${path}` : path;
}

/**
 * Prayer times that resolve back to the browser's anchor times (`resolveAnchor` adds the fixed minutes after a prayer).
 * Only the five «after-…» anchors are mapped back; «before-sleep» is recomputed from isha with the same clamp the
 * browser used, so it matches.
 */
function anchorPrayerTimes(times: Record<PrayerAnchor, string> | undefined): PrayerTimes | undefined {
  if (!times) return undefined;
  const back = (t: string) => shiftTime(t, -AFTER_PRAYER_MINUTES);
  return {
    fajr: back(times['after-fajr']),
    dhuhr: back(times['after-dhuhr']),
    asr: back(times['after-asr']),
    maghrib: back(times['after-maghrib']),
    isha: back(times['after-isha']),
  };
}

export function planPushes(input: PushPlanInput): PlannedPush[] {
  const { store, habits, timeZone, locale, now } = input;
  const end = new Date(now.getTime() + (input.windowHours ?? PUSH_WINDOW_HOURS) * 3_600_000);
  const { date: today, time: nowTime } = zonedParts(now, timeZone);
  const lastDay = zonedParts(end, timeZone).date;
  const days = diffDays(today, lastDay) + 1;
  const texts = TEXTS[locale];
  const policy = NOTIFY_TEXTS[locale];
  const plansById = new Map(store.plans.map((p) => [p.id, p]));
  const entries = notificationPlan({
    store,
    // The review day is the account's synced setting (beta notes 2026-12), whatever the browser last sent.
    prefs: { ...(input.prefs ?? DEFAULT_NOTIFICATION_PREFS), reviewDay: reviewDayOf(store), privateMoment: false },
    today,
    now: nowTime,
    days,
    dayOptions: {
      hijriOffset: store.settings.hijriOffset,
      defaultRuleOf: (plan) => habitFor(plan, habits)?.defaultRule,
    },
    defaultSlotsOf: (plan) => habitFor(plan, habits)?.defaultSlots,
    habitOf: (plan) => habitFor(plan, habits),
    prayerTimesOn: (date) => anchorPrayerTimes(input.anchorTimes?.[date]),
    occasions: (input.occasions ?? []).map((o) => ({ key: o.key, titleAr: o.titleAr, titleEn: o.titleEn, deed: o.deed, rule: o.rule })),
    kinds: PUSH_KINDS.filter((kind) => kindEnabled(input.copy, kind)),
  });
  // The approved words of an entry (its key picks among several); a field left out keeps the built-in words below.
  const approved = (entry: { kind: NotificationKind; key: string }, vars: Record<string, string> = {}) =>
    copyWords(input.copy, entry.kind, entry.key, locale, vars);
  const occasionsByKey = new Map((input.occasions ?? []).map((o) => [o.key, o]));

  const out: Omit<PlannedPush, 'digest'>[] = [];
  for (const entry of entries) {
    const fireAt = zonedToUtc(entry.date, entry.time, timeZone);
    if (fireAt <= now || fireAt > end) continue;
    const practice = sitePath(locale, '/practice');
    if (entry.kind === 'habit') {
      const plan = plansById.get(entry.planId ?? '');
      if (!plan) continue;
      const habit = habitFor(plan, habits);
      const named = habit ? (locale === 'ar' ? habit.titleAr : habit.titleEn) : plan.title;
      const title = plan.unit === 'slips' ? texts.slipsTitle : named;
      // A slips habit and one with no time (`isTimeless`, reminded in the evening) ask for the day, not «المطلوب اليوم».
      if (plan.unit === 'slips' || (habit?.track !== undefined && isTimeless(habit))) {
        out.push({ key: entry.key, fireAt, title, body: texts.slipsBody, url: practice, tag: `habit-${plan.id}` });
        continue;
      }
      const amount = formatAmount(requiredOnDay(store, plan, entry.date), plan.unit, habit, locale);
      const body = approved(entry, { amount }).body ?? texts.habitBody(amount);
      out.push({ key: entry.key, fireAt, title, body, url: practice, tag: `habit-${plan.id}` });
    } else if (entry.kind === 'periodic') {
      const ids = new Set(entry.relativeIds ?? []);
      const kin = store.relatives.filter((r) => ids.has(r.id)).every((r) => (r.circle ?? 'kin') === 'kin');
      const count = entry.count ?? ids.size;
      out.push({
        key: `kinship:${entry.date}`,
        fireAt,
        title: approved(entry).title ?? (kin ? texts.kinshipTitle : texts.peopleTitle),
        body: kin ? texts.kinshipBody(count) : texts.peopleBody(count),
        url: sitePath(locale, '/practice/periodic'),
        tag: 'kinship',
      });
    } else if (entry.kind === 'evening') {
      const words = approved(entry);
      out.push({ key: entry.key, fireAt, title: words.title ?? policy.wirdTitle, body: words.body ?? policy.eveningBody, url: practice, tag: 'evening' });
    } else if (entry.kind === 'unlogged') {
      const words = approved(entry);
      // One tag with «evening»: the phone shows one of them.
      out.push({ key: entry.key, fireAt, title: words.title ?? policy.unloggedTitle, body: words.body ?? policy.unloggedBody, url: practice, tag: 'evening' });
    } else if (entry.kind === 'friday') {
      const words = approved(entry);
      out.push({
        key: entry.key,
        fireAt,
        title: words.title ?? policy.fridayTitle,
        body: words.body ?? policy.fridayBody,
        url: sitePath(locale, '/practice/review?tab=week'),
        tag: 'friday',
      });
    } else if (entry.kind === 'occasion') {
      const first = occasionsByKey.get(entry.occasions?.[0] ?? '');
      if (!first) continue;
      const occasion = locale === 'ar' ? first.titleAr : first.titleEn;
      const words = approved(entry, { title: occasion });
      out.push({
        key: entry.key,
        fireAt,
        title: words.title ?? policy.occasionTitle,
        body: words.body ?? policy.occasionBody(occasion),
        url: sitePath(locale, `/good-deeds/${encodeURIComponent(first.deed)}`),
        tag: 'occasion',
      });
    } else if (entry.kind === 'strategy') {
      const body = policy.strategyBody(entry.strategy ?? '');
      if (!body) continue;
      out.push({ key: entry.key, fireAt, title: approved(entry).title ?? policy.strategyTitle, body, url: sitePath(locale, '/practice/strategies'), tag: 'strategy' });
    } else if (entry.kind === 'intention') {
      const words = approved(entry);
      out.push({
        key: entry.key,
        fireAt,
        title: words.title ?? policy.intentionTitle,
        body: words.body ?? policy.intentionBody,
        url: sitePath(locale, '/practice/review'),
        tag: 'intention',
      });
    } else if (entry.kind === 'fardEarly' && entry.prayer) {
      const prayer = entry.prayer;
      const words = approved(entry, { prayer: FARD_LABELS[locale].prayers[prayer] });
      out.push({
        key: entry.key,
        fireAt,
        title: words.title ?? policy.fardEarlyTitle(prayer),
        body: words.body ?? policy.fardEarlyBody(prayer),
        url: practice,
        tag: `fard-early-${prayer}`,
      });
    } else if (entry.kind === 'digest') {
      out.push({ key: entry.key, fireAt, title: approved(entry).title ?? policy.wirdTitle, body: policy.digestBody(entry.count ?? 1), url: practice, tag: 'digest' });
    }
  }

  out.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime() || (a.key < b.key ? -1 : 1));
  return out.slice(0, input.limit ?? MAX_PUSH_PER_WINDOW).map((item) => ({ ...item, digest: digestOf(item) }));
}
