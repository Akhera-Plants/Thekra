/**
 * The site header (owner round 6, C-07 b / C-05 a; docs/plan/2026-11-09-owner-round-6.md §1), built from practice-core
 * `WEB_HEADER` and `WEB_ACCOUNT_MENU`: the links «الرئيسية · عاداتي · تذكّر الآخرة · الطاعات · التوبات · شعب الإيمان» (round 8, F2), then
 * «المزيد ▾» (الاستراتيجيات، المحفوظات، المقروء؛ «صحبة (في التطبيق)» is hidden for now: `CIRCLES_SHOWN`), then the account avatar menu (الحساب، الإعدادات،
 * تسجيل الخروج). An item of «المزيد» is never also a header link, and the settings live only in the account menu.
 * Every item is a `NAV_FEATURES` key: its route comes from the shared map, and `header-menu.spec.ts` checks the labels
 * in the message files against it. One exception: the header names `sins` «التوبات» (round 8, F2); its page and the app
 * keep «تخفَّف من ذنب». On a phone the drawer holds the same links and «المزيد» items.
 */
import { AKHIRA_TOPIC, navFeature, WEB_ACCOUNT_MENU, WEB_HEADER } from '@thekra/practice-core';

export type HeaderLinkKey = 'home' | 'good-deeds' | 'akhira' | 'sins' | 'branches' | 'habits';
export type HeaderMoreKey = 'strategies' | 'saved' | 'reads' | 'circles';
export type HeaderAccountKey = 'account' | 'settings';
export type HeaderMenuKey = HeaderLinkKey | HeaderMoreKey;

export interface HeaderMenuItem<K extends string = HeaderMenuKey> {
  key: K;
  /** The web route; null for «صحبة», which lives in the app (it opens a short note instead). */
  href: string | null;
}

function item<K extends string>(key: K): HeaderMenuItem<K> {
  const feature = navFeature(key);
  if (!feature) throw new RangeError(`Unknown nav feature: ${key}`);
  return { key, href: feature.web };
}

/**
 * «تذكّر الآخرة» (owner round 7): the texts on Paradise and the Hereafter are not one of «الطاعات»; their topic is a
 * header link of its own, right before «الطاعات» (round 8, F2), and the good-deeds list leaves it out. A web page the shared map does
 * not list (the topic page itself; practice-core `AKHIRA_TOPIC`, shared with the app).
 */
export { AKHIRA_TOPIC };
export const AKHIRA_ITEM: HeaderMenuItem<'akhira'> = { key: 'akhira', href: `/good-deeds/${AKHIRA_TOPIC}` };

export const HEADER_LINKS: readonly HeaderMenuItem<HeaderLinkKey>[] = (WEB_HEADER.links as readonly HeaderLinkKey[]).flatMap(
  (key): HeaderMenuItem<HeaderLinkKey>[] => (key === 'good-deeds' ? [AKHIRA_ITEM, item(key)] : [item(key)]),
);
/** «صحبة» is not shown on the web for now (owner 2026-12-11, as in the app's trial layouts); its dialog stays. */
export const CIRCLES_SHOWN = false;

/**
 * «المقروء» (owner 2026-12-11: the web has no «الأبواب» page, so it sits in «المزيد» right after «المحفوظات», as the two
 * sit side by side in the app). A web page the shared map does not list.
 */
export const READS_ITEM: HeaderMenuItem<'reads'> = { key: 'reads', href: '/reads' };

export const HEADER_MORE: readonly HeaderMenuItem<HeaderMoreKey>[] = (WEB_HEADER.more as readonly HeaderMoreKey[])
  .filter((key) => CIRCLES_SHOWN || key !== 'circles')
  .flatMap((key): HeaderMenuItem<HeaderMoreKey>[] => (key === 'saved' ? [item(key), READS_ITEM] : [item(key)]));
/**
 * The account menu's pages. «الحساب» and «الإعدادات» share the settings page in the map; «الحساب» opens it at its
 * account group (`#account`).
 */
export const HEADER_ACCOUNT: readonly HeaderMenuItem<HeaderAccountKey>[] = (WEB_ACCOUNT_MENU as readonly HeaderAccountKey[]).map(
  (key) => {
    const entry = item(key);
    return key === 'account' && entry.href ? { key, href: `${entry.href}#account` } : entry;
  },
);

export const HEADER_MENU_ITEMS: readonly HeaderMenuItem[] = [...HEADER_LINKS, ...HEADER_MORE];

/**
 * The item that marks the current page (locale prefix already removed), or null. The deepest route wins:
 * «الاستراتيجيات» lives under `/practice` but is an item of its own; every other practice page is «عاداتي», and «تخفّف»
 * (`/practice/leave-sin`) belongs to «عاداتي» too (a program is a habit of type «تخفّف»). «الرئيسية» marks only `/`.
 */
export function currentHeaderItem(pathname: string): HeaderMenuKey | null {
  if (pathname === '/' || pathname === '') return 'home';
  const under = (href: string) => href !== '/' && (pathname === href || pathname.startsWith(`${href}/`));
  const hits = HEADER_MENU_ITEMS.filter((entry): entry is HeaderMenuItem & { href: string } => entry.href !== null && under(entry.href));
  hits.sort((a, b) => b.href.length - a.href.length);
  return hits[0]?.key ?? null;
}

/** True when the current page is one of «المزيد» (the trigger is then marked). */
export function isMoreCurrent(current: HeaderMenuKey | null): boolean {
  return current !== null && HEADER_MORE.some((entry) => entry.key === current);
}
