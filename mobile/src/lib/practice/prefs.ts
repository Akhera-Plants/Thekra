/**
 * App-only practice preferences, stored next to the practice-core Store (AsyncStorage
 * `thekra.practice.prefs.v1`). Never synced: reminder switches and times («التنبيهات»: practice-core `NotificationPrefs`), the «فروضي وأدواري» roles, the
 * sin-program lock, «السماح بتصوير شاشات تخفَّف» and «إظهار التاريخ الهجري».
 * The reminder rule of a plan now lives on the plan (`plan.rule`, synced) and the free minutes in the Store
 * settings (`settings.freeMinutesPerDay`, synced), «قضاء الصيام» in `settings.fastingQada` (synced; an older build's device copy waits in
 * `deviceFastingQada` for the member's choice); `legacyPrefs` reads the old fields once to migrate them.
 * Parsing is defensive and never throws.
 */

import {
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_TODAY_TEXT_SOURCE,
  isValidTime,
  parseMyReminders,
  parseNotificationPrefs,
  parsePrayerCache,
  parsePrayerSettings,
  parseTodayTextSource,
  validateRule,
  type LocalTime,
  type MyReminder,
  type PrayerCache,
  type PrayerSettings,
  type Rule,
  type TodayTextSource,
  parseFastingQada,
  type FastingQada,
} from '@thekra/practice-core';
import { parseFardPeriodicPlans, type FardPeriodicPlans } from './periodic-suggestions';

export const PREFS_KEY = 'thekra.practice.prefs.v1';

export const ROLE_KEYS = ['parents', 'spouse', 'children', 'work', 'study', 'home'] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

/** The calm sign-in reminder for a guest with practice data on the device shows at most once in this many days. */
export const SIGN_IN_REMINDER_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface PracticePrefs {
  v: 1;
  /**
   * Local notifications for habit plans. On by default (the add flow asks for reminder times); the permission is
   * asked when the first habit is added. A stored value, on or off, is always kept.
   */
  habitReminders: boolean;
  kinshipReminders: boolean;
  /** Relatives' nicknames in the notification body. Off by default: notifications show on the lock screen. */
  kinshipShowNames: boolean;
  kinshipTime: LocalTime;
  /** Sin-program reminders. Their title is always the generic «تذكرة من ذكرى». */
  sinReminders: boolean;
  sinReminderTime: LocalTime;
  /**
   * The reminder of «محاسبة المساء» (redesign §4.4; owner round 4): once a day while a habit is not done. Off by
   * default; Settings turns it on and off with the evening review card, and `eveningTime` follows the card's
   * `HeartPrefs.eveningFrom`.
   */
  eveningNudge: boolean;
  eveningTime: LocalTime;
  /**
   * The weekly review's reminder (the keys keep their first name, Friday's), on the review day of the synced settings
   * (practice-core `reviewDayOf`). On by default; Settings switches it with the weekly review card.
   */
  fridayReminder: boolean;
  fridayTime: LocalTime;
  /** «فروضي وأدواري» roles (the free minutes are in the Store settings). */
  roles: RoleKey[];
  /**
   * Unused since 2026-11-01 (the vault key is always kept behind biometrics, vault-runner.ts); parsed so older prefs
   * stay readable.
   */
  rememberVaultKey: boolean;
  /** Unused since 2026-11-01 («تخفَّف» always opens with the fingerprint / face); parsed for older prefs. */
  sinLock: boolean;
  /** «السماح بتصوير شاشات تخفَّف» (owner round 10): off = no capture there, and nothing of them in the recent apps. */
  sinScreenCapture: boolean;
  /** «شعبة الأسبوع» on «ورد اليوم»: only for a member who chose to study the branches of faith. Off by default. */
  weekBranch: boolean;
  /** «إظهار التاريخ الهجري»: the Hijri date next to the Gregorian one on «ورد اليوم» and «سجلّي». Off by default. */
  showHijri: boolean;
  /**
   * «مناسبة قريبة» (owner round 5, F-17): one reminder the evening before a coming occasion of the catalog (Arafah, the
   * white days…). Opt-in, off by default.
   */
  occasionReminders: boolean;
  occasionTime: LocalTime;
  /**
   * Round 6 (C-19, practice-core `NotificationPrefs`): the weekly strategy reminder is back (the chosen strategies, one
   * a week rotating, on the member's day and time; none chosen = none planned), the «نية اليوم» reminder (opt-in), and
   * one switch per habit / periodic plan (`mutedPlans`, by plan id) and per periodic act (`mutedActs`, by
   * practice-core `periodic.ts` key; `silat` = every people list).
   */
  /**
   * The strategies chosen in round 6 (practice-core `NotificationPrefs.strategies`). A new key on purpose: the round-4
   * `strategies` some devices still store were dropped in round 5 (F-12 a) and must not come back unasked.
   */
  weeklyStrategies: string[];
  strategyDay: number;
  strategyTime: LocalTime;
  intentionReminder: boolean;
  intentionTime: LocalTime;
  /** «أول وقتها» at a prayer's time (2026-12-19): on by default; it rings only when the marks call for it. */
  fardEarly: boolean;
  /** What is not logged yet, today or on a day whose time to be logged ends (2026-12-22): on by default. */
  unloggedReminder: boolean;
  mutedPlans: string[];
  mutedActs: string[];
  /** «تذكيراتي» (phase 6): the user's own short lines, on this device only (≤ 120 characters, at most 20). */
  myReminders: MyReminder[];
  /** «أوقات الصلاة»: the city whose prayer times anchor «بعد الفجر»… slots; null = default times. */
  prayer: PrayerSettings | null;
  /** 30 days of AlAdhan times for `prayer` (fetched on foreground when it runs low). */
  prayerCache: PrayerCache | null;
  /** «نص اليوم» of the home-screen widget: where its daily text comes from. */
  todayText: TodayTextSource;
  /**
   * When the guest's sign-in reminder on «عاداتي» last showed (ISO time), null = never. Older builds stored the trial
   * layout switch (`homeLayout`) and three trial switches (`strategiesPlace`, `messagesPlace`, `momentIcon`); they are
   * ignored.
   */
  signInReminderAt: string | null;
  /** «لاحقًا» was the answer to the gender question of «فرائضي»: it is not asked again there (the settings still have it). */
  genderPostponed: boolean;
  /**
   * «قضاء الصيام» an older build kept on this device only (stored as `fastingQada`). Its sign-out did not clear it, so
   * it may be another member's: it is never uploaded by itself. A signed-in member is asked once to save it to their
   * data or delete it (owner round 8, R7); either answer clears it, and so does a sign-out (`wipeAll`). A guest's stays here untouched.
   */
  deviceFastingQada: FastingQada | null;
  /**
   * The plans added from «فرائضي › فرائض دورية» (a member's own periodic acts), by فريضة. «فرائضي»
   * lists them and «الأعمال الدورية» leaves them out; an id whose plan is gone is dropped.
   */
  fardPeriodicPlans: FardPeriodicPlans;
}

export const DEFAULT_PREFS: PracticePrefs = {
  v: 1,
  habitReminders: true,
  kinshipReminders: false,
  kinshipShowNames: false,
  kinshipTime: '18:00',
  sinReminders: false,
  sinReminderTime: '21:00',
  eveningNudge: false,
  eveningTime: '21:00',
  fridayReminder: true,
  fridayTime: '17:00',
  roles: [],
  rememberVaultKey: false,
  sinLock: false,
  sinScreenCapture: false,
  weekBranch: false,
  showHijri: false,
  occasionReminders: DEFAULT_NOTIFICATION_PREFS.occasions,
  occasionTime: DEFAULT_NOTIFICATION_PREFS.occasionTime,
  weeklyStrategies: [],
  strategyDay: DEFAULT_NOTIFICATION_PREFS.strategyDay,
  strategyTime: DEFAULT_NOTIFICATION_PREFS.strategyTime,
  intentionReminder: DEFAULT_NOTIFICATION_PREFS.intentionReminder,
  intentionTime: DEFAULT_NOTIFICATION_PREFS.intentionTime,
  fardEarly: DEFAULT_NOTIFICATION_PREFS.fardEarly,
  unloggedReminder: DEFAULT_NOTIFICATION_PREFS.unloggedReminder,
  mutedPlans: [],
  mutedActs: [],
  myReminders: [],
  prayer: null,
  prayerCache: null,
  todayText: DEFAULT_TODAY_TEXT_SOURCE,
  signInReminderAt: null,
  genderPostponed: false,
  deviceFastingQada: null,
  fardPeriodicPlans: {},
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function parsePrefs(json: unknown): PracticePrefs {
  let raw: unknown = json;
  if (typeof json === 'string') {
    try {
      raw = JSON.parse(json);
    } catch {
      return { ...DEFAULT_PREFS, myReminders: [], fardPeriodicPlans: {} };
    }
  }
  if (!isRecord(raw) || raw.v !== 1) return { ...DEFAULT_PREFS, myReminders: [], fardPeriodicPlans: {} };
  const bool = (k: keyof PracticePrefs) => (typeof raw[k] === 'boolean' ? (raw[k] as boolean) : (DEFAULT_PREFS[k] as boolean));
  const time = (k: 'kinshipTime' | 'sinReminderTime' | 'eveningTime' | 'fridayTime' | 'occasionTime' | 'strategyTime' | 'intentionTime') =>
    isValidTime(raw[k]) ? (raw[k] as string) : DEFAULT_PREFS[k];
  // The round-6 switches are read through practice-core's own parser (known strategy keys, bounded id lists).
  const notify = parseNotificationPrefs({
    strategies: raw.weeklyStrategies,
    strategyDay: raw.strategyDay,
    mutedPlans: raw.mutedPlans,
    mutedActs: raw.mutedActs,
  });
  return {
    v: 1,
    habitReminders: bool('habitReminders'),
    kinshipReminders: bool('kinshipReminders'),
    kinshipShowNames: bool('kinshipShowNames'),
    kinshipTime: time('kinshipTime'),
    sinReminders: bool('sinReminders'),
    sinReminderTime: time('sinReminderTime'),
    eveningNudge: bool('eveningNudge'),
    eveningTime: time('eveningTime'),
    fridayReminder: bool('fridayReminder'),
    fridayTime: time('fridayTime'),
    rememberVaultKey: bool('rememberVaultKey'),
    sinLock: bool('sinLock'),
    sinScreenCapture: bool('sinScreenCapture'),
    weekBranch: bool('weekBranch'),
    showHijri: bool('showHijri'),
    occasionReminders: bool('occasionReminders'),
    occasionTime: time('occasionTime'),
    weeklyStrategies: notify.strategies,
    strategyDay: notify.strategyDay,
    strategyTime: time('strategyTime'),
    intentionReminder: bool('intentionReminder'),
    intentionTime: time('intentionTime'),
    fardEarly: bool('fardEarly'),
    unloggedReminder: bool('unloggedReminder'),
    mutedPlans: notify.mutedPlans,
    mutedActs: notify.mutedActs,
    myReminders: parseMyReminders(raw.myReminders),
    prayer: parsePrayerSettings(raw.prayer),
    prayerCache: parsePrayerCache(raw.prayerCache),
    todayText: parseTodayTextSource(raw.todayText),
    signInReminderAt: typeof raw.signInReminderAt === 'string' && !Number.isNaN(Date.parse(raw.signInReminderAt)) ? raw.signInReminderAt : null,
    genderPostponed: bool('genderPostponed'),
    deviceFastingQada: parseFastingQada(raw.deviceFastingQada ?? raw.fastingQada),
    fardPeriodicPlans: parseFardPeriodicPlans(raw.fardPeriodicPlans),
    roles: Array.isArray(raw.roles)
      ? (raw.roles.filter((r) => (ROLE_KEYS as readonly string[]).includes(r as string)) as RoleKey[])
      : [],
  };
}

/** Adds or removes one id of a mute list (`mutedPlans`, `mutedActs`). */
export function muted(list: readonly string[], id: string, mute: boolean): string[] {
  const rest = list.filter((x) => x !== id);
  return mute ? [...rest, id] : rest;
}

/**
 * True when adding a habit should ask for the notification permission now: it is the first habit and habit
 * reminders are on (the default). Someone who turned them off is never asked here.
 */
export function shouldAskOnFirstHabit(planCountBefore: number, prefs: Pick<PracticePrefs, 'habitReminders'>): boolean {
  return planCountBefore === 0 && prefs.habitReminders;
}

/**
 * True when the guest's sign-in reminder may show again: never shown, or {@link SIGN_IN_REMINDER_DAYS} days ago. A time
 * after `now` (the device clock was set back) counts as due, so the reminder is not held back for good.
 */
export function signInReminderDue(lastShownAt: string | null, now: Date): boolean {
  if (lastShownAt === null) return true;
  const elapsed = now.getTime() - Date.parse(lastShownAt);
  return elapsed < 0 || elapsed >= SIGN_IN_REMINDER_DAYS * DAY_MS;
}

/**
 * Whether the practice data on this device may be shown: `open`, `pending` (wait for the session) or `signIn` (ask for
 * the sign-in instead).
 */
export type PracticeAccess = 'open' | 'pending' | 'signIn';

/**
 * Local-first is for a copy that belongs to no account (practice-core `ownerRelation` «guest»): the guest's own data, open
 * with or without a session. A copy linked to an account (`owner`, practice-store `SYNC_META_KEY`) is that member's: with
 * nobody signed in (an expired session, a sign-out that did not finish, someone else holding the phone) it is never
 * shown, and the sign-in is asked for. With a session it opens: the same account's data, or another account's, which the
 * sync wipes first (sync-runner `ensureAccount`). `account` is the signed-in user's id, null for nobody, undefined while
 * the session is not known yet. «تخفَّف» programs are always an account's (they start only after a sign-in and live in its
 * vault): a copy that holds any (`holdsPrograms`) counts as linked even before its first sync names the owner.
 */
export function practiceAccess(owner: string | null | undefined, account: string | null | undefined, holdsPrograms = false): PracticeAccess {
  if (!owner && !holdsPrograms) return 'open';
  if (account === undefined) return 'pending';
  return account === null ? 'signIn' : 'open';
}

/** Fields of the first prefs version that moved into the synced Store (migrated once by practice-store). */
export function legacyPrefs(json: unknown): { planRules: Record<string, Rule>; freeMinutesPerDay: number | null } {
  let raw: unknown = json;
  if (typeof json === 'string') {
    try {
      raw = JSON.parse(json);
    } catch {
      raw = null;
    }
  }
  const planRules: Record<string, Rule> = {};
  if (!isRecord(raw)) return { planRules, freeMinutesPerDay: null };
  if (isRecord(raw.planRules)) {
    for (const [id, rule] of Object.entries(raw.planRules)) if (validateRule(rule) === null) planRules[id] = rule as Rule;
  }
  const free = raw.freeMinutesPerDay;
  return {
    planRules,
    freeMinutesPerDay: typeof free === 'number' && Number.isInteger(free) && free >= 0 && free <= 1440 ? free : null,
  };
}
