/**
 * The addresses of the site's pages, checked before any request (round 9, و10 و26). Pure (data imports only): the proxy
 * uses it to answer an address that cannot exist with a real 404 before the page streams (under `[locale]/loading.tsx`
 * a `notFound()` inside the page can only send 200 with noindex).
 */
import { BRANCH_VOLUMES } from '@/lib/branch-volumes';
import { readInviteCode } from '@/lib/invite-code';

const SURAH_COUNT = 114;
/** Al-Baqarah, the longest surah: no verse number is higher. */
const MOST_AYAHS = 286;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VERSE_PATH = /^(?:\/en)?\/quran\/([^/]+)\/([^/]+)\/?$/;
const HADITH_PATH = /^(?:\/en)?\/(?:hadith|quotes)\/([^/]+)\/?$/;
const BRANCH_PATH = /^(?:\/en)?\/branches\/([^/]+)\/?$/;
const INVITE_PATH = /^(?:\/en)?\/invite\/([^/]+)\/?$/;
const BRANCH_COUNT = BRANCH_VOLUMES[BRANCH_VOLUMES.length - 1].to;

/**
 * Every page under `app/[locale]`, route groups left out; `[name]` stands for one segment. The spec keeps this list equal
 * to the page files, so a new page is never answered with 404.
 */
export const PAGE_ROUTES = [
  '/',
  '/about',
  '/admin',
  '/admin/beta-notes',
  '/admin/circle-reports',
  '/admin/flags',
  '/admin/good-deeds',
  '/admin/link-concerns',
  '/admin/linking',
  '/admin/notifications',
  '/admin/practice-method',
  '/admin/quotes',
  '/admin/quotes/[id]',
  '/admin/quotes/new',
  '/admin/reminder-sets',
  '/admin/sins',
  '/admin/sources',
  '/admin/sync',
  '/admin/tags',
  '/admin/users',
  '/branches',
  '/branches/[number]',
  '/dev/kit',
  '/favorites',
  '/favorites/reminders',
  '/feelings/[tagSlug]',
  '/forgot-password',
  '/good-deeds',
  '/good-deeds/[slug]',
  '/hadith/[id]',
  '/invite/[code]',
  '/login',
  '/not-me',
  '/offline',
  '/practice',
  '/practice/habits',
  '/practice/habits/[id]',
  '/practice/leave-sin',
  '/practice/leave-sin/moment',
  '/practice/periodic',
  '/practice/prayers',
  '/practice/record',
  '/practice/review',
  '/practice/strategies',
  '/practice/tawba',
  '/quotes/[id]',
  '/quran/[surah]/[ayah]',
  '/reads',
  '/register',
  '/reset-password',
  '/settings',
  '/settings/notifications',
  '/settings/prayer-times',
  '/settings/security',
  '/sins',
  '/sins/[slug]',
  '/verify-email',
] as const;

const PAGE_PATTERNS = PAGE_ROUTES.map((route) => new RegExp(`^${route.replace(/\[[^\]]+\]/g, '[^/]+')}/?$`));

/** `/quran/{surah}/{ayah}` can name a verse: whole numbers, surah 1–114, ayah 1–286. */
export function isVerseAddress(surah: number, ayah: number): boolean {
  return Number.isInteger(surah) && Number.isInteger(ayah) && surah >= 1 && surah <= SURAH_COUNT && ayah >= 1 && ayah <= MOST_AYAHS;
}

/** Texts are addressed by UUID (`/hadith/{id}`). */
export function isTextId(id: string): boolean {
  return UUID_RE.test(id);
}

/** A verse or text path that cannot name anything (`/quran/115/1`, `/hadith/999999999`). Other paths: false. */
export function isMalformedTextPath(pathname: string): boolean {
  const verse = VERSE_PATH.exec(pathname);
  if (verse) return !isVerseAddress(Number(verse[1]), Number(verse[2]));
  const hadith = HADITH_PATH.exec(pathname);
  // A UUID has no `%`: an escaped id is malformed as it stands, and decoding it could throw (`%E0%A4%A`).
  if (hadith) return !isTextId(hadith[1] ?? '');
  return false;
}

/**
 * An address no page can answer: no page has this path (`/nope-page`, which the catch-all would render with 200), or
 * its id cannot exist (`/quran/115/1`, `/branches/999` past the 77 branches, `/invite/abc`). Ids that are well formed
 * but missing (`/sins/<slug>`) are the page's own `notFound()`.
 */
export function isMissingPath(pathname: string): boolean {
  const path = pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  if (!PAGE_PATTERNS.some((pattern) => pattern.test(path))) return true;
  if (isMalformedTextPath(pathname)) return true;
  const branch = BRANCH_PATH.exec(pathname);
  if (branch) {
    const number = Number(branch[1]);
    return !(/^\d+$/.test(branch[1] ?? '') && number >= 1 && number <= BRANCH_COUNT);
  }
  const invite = INVITE_PATH.exec(pathname);
  if (invite) return readInviteCode(invite[1] ?? '') === null;
  return false;
}
