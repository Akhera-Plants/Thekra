/**
 * «المزيد» (round 6 §1, docs/plan/2026-11-09-owner-round-6.md; practice-core `APP_MORE`): the web header's «المزيد»
 * (الاستراتيجيات، المحفوظات، صحبة), then the settings rows. No «تصفّح النصوص», no people page, and no «بستان العادات» (it
 * is a tab of «سجلّي», owner round 10). Every row is a feature of the shared navigation map (practice-core `nav-map.ts`): its route comes from there,
 * and a test holds its Arabic and English label to the map's names, so the app and the website cannot drift apart. The
 * app's last tab, «حسابي», shows it without a few rows (`ACCOUNT_MENU`).
 *
 * `members` rows open «تسجيل الدخول» for a guest first (then the screen). Icons are chosen in the screen; this list is
 * pure so a test can check it.
 */

import type { Href } from 'expo-router';
import { APP_MORE, navFeature } from '@thekra/practice-core';

/** The nav-map keys «المزيد» lists (practice-core `APP_MORE`). */
export type MoreKey =
  | 'strategies'
  | 'saved'
  | 'circles'
  | 'account'
  | 'privacy'
  | 'notifications'
  | 'prayer-times'
  | 'appearance'
  | 'about';

export interface MoreItem {
  /** The feature's key in practice-core `NAV_FEATURES`. */
  key: MoreKey;
  /** i18n key of the label; equal to the nav-map name in both languages (tested). */
  labelKey: string;
  href: Href;
  /** The path handed to sign-in as `next`. */
  path: string;
  members: boolean;
}

export interface MoreGroup {
  key: 'mine' | 'settings';
  /** i18n key of the group heading (`settings`: the nav-map name «الإعدادات»). */
  titleKey: string;
  items: MoreItem[];
}

/** Rows a guest may open without signing in (reading and account rows). */
const OPEN_TO_GUESTS: ReadonlySet<MoreKey> = new Set(['account', 'privacy', 'appearance', 'about']);

/** The row of a nav-map feature (also used where a row lives outside «حسابي», like «المحفوظات» on «الأبواب»). */
export function moreItem(key: MoreKey): MoreItem {
  const app = navFeature(key)?.app;
  if (!app) throw new RangeError(`No app route for ${key}`);
  return { key, labelKey: `more.items.${key}`, href: app as Href, path: app, members: !OPEN_TO_GUESTS.has(key) };
}

export const MORE_MENU: readonly MoreGroup[] = [
  { key: 'mine', titleKey: 'more.groups.mine', items: APP_MORE.mine.map((k) => moreItem(k as MoreKey)) },
  { key: 'settings', titleKey: 'more.items.settings', items: APP_MORE.settings.map((k) => moreItem(k as MoreKey)) },
];

/** What a tap does: open the screen, or ask a guest to sign in first (then the screen). */
export function moreAction(entry: MoreItem, signedIn: boolean): { kind: 'open'; href: Href } | { kind: 'signIn'; next: string } {
  return entry.members && !signedIn ? { kind: 'signIn', next: entry.path } : { kind: 'open', href: entry.href };
}

/**
 * Rows «حسابي» leaves out of the nav map's «المزيد»: «المحفوظات» lives on «الأبواب» and «استراتيجيات العادات» inside
 * «عاداتي»; «أوقات الصلاة» and «صحبة» are not shown for now (owner 2026-12-11; their screens stay).
 */
const ACCOUNT_HIDDEN: ReadonlySet<MoreKey> = new Set(['saved', 'strategies', 'prayer-times', 'circles']);

/** «حسابي» (the last tab): the nav map's «المزيد» without the rows that live elsewhere or are hidden for now, and without a group left empty by them. */
export const ACCOUNT_MENU: readonly MoreGroup[] = MORE_MENU.map((group) => ({
  ...group,
  items: group.items.filter((entry) => !ACCOUNT_HIDDEN.has(entry.key)),
})).filter((group) => group.items.length > 0);
