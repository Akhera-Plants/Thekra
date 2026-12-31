import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isMalformedTextPath, isMissingPath, isVerseAddress, PAGE_ROUTES } from './text-address';

const LOCALE_APP = join(__dirname, '../../app/[locale]');

/** The page routes as the folders under `app/[locale]` give them: route groups dropped, the catch-all left out. */
function pageRoutesOnDisk(dir = LOCALE_APP, route = ''): string[] {
  const routes: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (name === 'page.tsx') routes.push(route || '/');
    if (!statSync(full).isDirectory() || name.startsWith('[...') || name.startsWith('_')) continue;
    routes.push(...pageRoutesOnDisk(full, /^\(.*\)$/.test(name) ? route : `${route}/${name}`));
  }
  return routes;
}

describe('isVerseAddress (و10)', () => {
  it('accepts a verse the Quran can have', () => {
    expect(isVerseAddress(1, 1)).toBe(true);
    expect(isVerseAddress(2, 286)).toBe(true);
    expect(isVerseAddress(114, 6)).toBe(true);
  });
  it('refuses what no surah has', () => {
    for (const [s, a] of [[115, 1], [0, 1], [2, 999], [2, 0], [Number.NaN, 1], [2.5, 1]] as const) {
      expect(isVerseAddress(s, a)).toBe(false);
    }
  });
});

describe('isMalformedTextPath (و26)', () => {
  it('flags verse and hadith paths that cannot exist, in both locales', () => {
    expect(isMalformedTextPath('/quran/115/1')).toBe(true);
    expect(isMalformedTextPath('/en/quran/2/999')).toBe(true);
    expect(isMalformedTextPath('/quran/x/1')).toBe(true);
    expect(isMalformedTextPath('/hadith/999999999')).toBe(true);
  });
  it('answers a broken escape with true instead of throwing (cycle 2, ر12)', () => {
    expect(isMalformedTextPath('/hadith/%E0%A4%A')).toBe(true);
    expect(isMalformedTextPath('/en/hadith/%')).toBe(true);
  });
  it('leaves real addresses and other pages alone', () => {
    expect(isMalformedTextPath('/quran/2/255')).toBe(false);
    expect(isMalformedTextPath('/en/hadith/0b6f7f9e-1c1a-4c2e-9a51-3b8c2a1d4e5f')).toBe(false);
    expect(isMalformedTextPath('/quran')).toBe(false);
    expect(isMalformedTextPath('/sins/ghibah')).toBe(false);
  });
});

describe('isMissingPath (round 9, و26)', () => {
  it('lists every page the app has, so no real page answers 404', () => {
    expect([...new Set(pageRoutesOnDisk())].sort()).toEqual([...PAGE_ROUTES].sort());
  });
  it('flags a path no page has, in both locales', () => {
    expect(isMissingPath('/nope-page')).toBe(true);
    expect(isMissingPath('/en/nope-page')).toBe(true);
    expect(isMissingPath('/about/x')).toBe(true);
    expect(isMissingPath('/quran/2')).toBe(true);
  });
  it('flags ids that cannot exist', () => {
    expect(isMissingPath('/branches/999')).toBe(true);
    expect(isMissingPath('/branches/0')).toBe(true);
    expect(isMissingPath('/branches/1.5')).toBe(true);
    expect(isMissingPath('/invite/abc')).toBe(true);
    expect(isMissingPath('/quotes/0000')).toBe(true);
    expect(isMissingPath('/quran/115/1')).toBe(true);
  });
  it('leaves real addresses alone', () => {
    for (const path of ['/', '/en', '/about', '/en/practice/habits/abc', '/branches/77', '/branches/1', '/invite/ABCDE-FGHJK', '/sins/ghibah', '/feelings/anger', '/quotes/09208c21-3e22-4c97-8564-8f297e404f66', '/quran/2/255', '/settings/prayer-times']) {
      expect(isMissingPath(path), path).toBe(false);
    }
  });
});
