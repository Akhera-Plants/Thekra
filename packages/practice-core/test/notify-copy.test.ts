import { describe, expect, it } from 'vitest';
import {
  copyWords,
  fillNotificationText,
  kindEnabled,
  notificationTextProblems,
  parseNotificationCopy,
  placeholdersOf,
  type NotificationCopy,
} from '../src/index.js';

const copy: NotificationCopy = {
  disabled: ['evening'],
  texts: {
    fardEarly: [
      { id: 'a', ar: { title: '{prayer}: أول وقتها', body: 'نص أ' }, en: { title: '{prayer}', body: 'text a' } },
      { id: 'b', ar: { body: 'نص ب' }, en: { body: 'text b' } },
    ],
  },
};

describe('notification words reviewed at the desk (owner, 2026-12-21)', () => {
  it('stops a kind for everyone', () => {
    expect(kindEnabled(copy, 'evening')).toBe(false);
    expect(kindEnabled(copy, 'fardEarly')).toBe(true);
    expect(kindEnabled(undefined, 'evening')).toBe(true);
  });

  it('keeps the same words for the same reminder and lets the texts take turns', () => {
    const key = 'fardEarly:2026-12-21:dhuhr';
    expect(copyWords(copy, 'fardEarly', key, 'ar', { prayer: 'الظهر' })).toEqual(copyWords(copy, 'fardEarly', key, 'ar', { prayer: 'الظهر' }));
    const bodies = new Set(
      ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].flatMap((p) => [19, 20, 21, 22].map((d) => copyWords(copy, 'fardEarly', `fardEarly:2026-12-${d}:${p}`, 'ar').body)),
    );
    expect(bodies).toEqual(new Set(['نص أ', 'نص ب']));
  });

  it('fills placeholders and leaves a missing field to the sender', () => {
    const words = ['fajr', 'dhuhr', 'asr'].map((p) => copyWords(copy, 'fardEarly', `fardEarly:2026-12-21:${p}`, 'ar', { prayer: 'الظهر' }));
    for (const w of words) {
      if (w.body === 'نص أ') expect(w.title).toBe('الظهر: أول وقتها');
      else expect(w.title).toBeUndefined();
    }
    expect(copyWords(copy, 'friday', 'friday:2026-12-25', 'ar')).toEqual({});
    expect(fillNotificationText('{amount} و{x}', { amount: 'صفحتان' })).toBe('صفحتان و{x}');
  });

  it('refuses what the kind does not allow', () => {
    expect(notificationTextProblems('habit', 'title', 'عنوان')).toEqual(['fieldNotEditable']);
    expect(notificationTextProblems('habit', 'body', 'المطلوب اليوم')).toEqual(['missingPlaceholder']);
    expect(notificationTextProblems('habit', 'body', 'المطلوب اليوم: {amount}')).toEqual([]);
    expect(notificationTextProblems('friday', 'body', 'المحاسبة {prayer}')).toEqual(['unknownPlaceholder']);
    expect(notificationTextProblems('fardEarly', 'body', '{quote}')).toEqual(['quoteNotAllowed']);
    expect(notificationTextProblems('fardEarly', 'body', '{quote}', { hasQuote: true })).toEqual([]);
    expect(notificationTextProblems('fardEarly', 'body', 'بادر', { hasQuote: true })).toEqual(['quoteUnused']);
    expect(notificationTextProblems('occasion', 'body', '{quote} {title}', { hasQuote: true })).toEqual(['quoteNotAllowed']);
    expect(notificationTextProblems('evening', 'title', ' ')).toEqual(['empty']);
    expect(notificationTextProblems('evening', 'title', 'ط'.repeat(61))).toEqual(['tooLong']);
    expect(placeholdersOf('{prayer}: {quote}')).toEqual(['prayer', 'quote']);
  });

  it('reads a served or cached copy without throwing', () => {
    expect(parseNotificationCopy(null)).toEqual({ disabled: [], texts: {} });
    const parsed = parseNotificationCopy({
      disabled: ['evening', 'nope'],
      texts: {
        fardEarly: [{ id: 'a', ar: { title: 'ع', body: 'ن', extra: 1 }, en: { body: 'b' } }, { id: 2 }],
        habit: [{ id: 'h', ar: { title: 'ممنوع', body: 'المطلوب {amount}' }, en: { body: '{amount}' } }],
        digest: [{ id: 'q', ar: { title: '{quote}' }, en: {} }],
        unknown: [{ id: 'x', ar: {}, en: {} }],
      },
    });
    expect(parsed.disabled).toEqual(['evening']);
    expect(parsed.texts.fardEarly).toEqual([{ id: 'a', ar: { title: 'ع', body: 'ن' }, en: { body: 'b' } }]);
    expect(parsed.texts.habit).toEqual([{ id: 'h', ar: { body: 'المطلوب {amount}' }, en: { body: '{amount}' } }]);
    expect(parsed.texts.digest).toBeUndefined();
  });
});
