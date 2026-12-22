import { describe, expect, it } from 'vitest';
import { isMalformedTextPath, isVerseAddress } from './text-address';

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
