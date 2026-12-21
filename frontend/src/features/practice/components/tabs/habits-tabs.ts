/**
 * The six tabs of «عاداتي» (owner 2026-12-11, the app's trial layout B made the web's design): «الكل · عاداتي · فرائضي ·
 * توبتي · الأعمال الدورية · السجل». «الكل» is first and is `/practice` (the day's overview). Each tab is a route of its
 * own; «محاسبة النفس» (`/practice/review`) has no tab: it sits under «السجل», and its link is in the header beside
 * «رسائلي». Labels are `practice.tabs.<key>`.
 */

export type HabitsTabKey = 'all' | 'habits' | 'prayers' | 'tawba' | 'periodic' | 'record';

export const HABITS_TABS: readonly { key: HabitsTabKey; href: string }[] = [
  { key: 'all', href: '/practice' },
  { key: 'habits', href: '/practice/habits' },
  { key: 'prayers', href: '/practice/prayers' },
  { key: 'tawba', href: '/practice/tawba' },
  { key: 'periodic', href: '/practice/periodic' },
  { key: 'record', href: '/practice/record' },
];

/** «محاسبة النفس»: no tab of its own; its link sits beside «رسائلي» in the header (`ReviewEntryLink`). */
export const REVIEW_HREF = '/practice/review';

/** Routes without a tab of their own, marked as the tab they sit under. */
const UNDER_TAB: Readonly<Record<string, HabitsTabKey>> = { [REVIEW_HREF]: 'record' };

/** The tab a path belongs to (locale prefix removed), or null outside «عاداتي». A habit page belongs to «عاداتي». */
export function habitsTabOf(pathname: string): HabitsTabKey | null {
  const exact = HABITS_TABS.find((tab) => tab.href === pathname);
  if (exact) return exact.key;
  const under = Object.entries(UNDER_TAB).find(([href]) => pathname === href || pathname.startsWith(`${href}/`));
  if (under) return under[1];
  return HABITS_TABS.find((tab) => tab.href !== '/practice' && pathname.startsWith(`${tab.href}/`))?.key ?? null;
}

/**
 * `?tab=` keys from older links and the app (`/habits?tab=…`), new and old, on their web route: «اليوم» / «ورد اليوم»
 * open «الكل»; the people and kinship pages open «الأعمال الدورية»; «محاسبة النفس» keeps its page under «السجل».
 */
const TAB_ROUTES: Readonly<Record<string, string>> = {
  all: '/practice',
  today: '/practice',
  wird: '/practice',
  habits: '/practice/habits',
  'my-habits': '/practice/habits',
  plan: '/practice/habits',
  prayers: '/practice/prayers',
  fard: '/practice/prayers',
  qada: '/practice/prayers',
  tawba: '/practice/tawba',
  periodic: '/practice/periodic',
  people: '/practice/periodic',
  kinship: '/practice/periodic',
  review: '/practice/review',
  record: '/practice/record',
};

/** The route a `?tab=` value asks for, or null when it is unknown or empty. */
export function habitsTabRoute(raw: string | null): string | null {
  if (!raw || !Object.prototype.hasOwnProperty.call(TAB_ROUTES, raw)) return null;
  return TAB_ROUTES[raw] ?? null;
}
