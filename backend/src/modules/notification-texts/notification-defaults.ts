import {
  FARD_LABELS,
  NOTIFY_TEXTS,
  type NotificationKind,
  type NotificationTextField,
} from '@thekra/practice-core';
import { TEXTS } from '../push/push-planner.js';

/**
 * The built-in words of every kind, as templates, for «مراجعة التنبيهات»: what goes out while a kind has no approved
 * text. Taken from the senders' own words (practice-core NOTIFY_TEXTS, the web push planner); the private moment's
 * words live in the app only (mobile i18n `practice.notify.sinBody`, `SIN_REMINDER_TITLE`), so they are repeated here.
 * A field the desk cannot write is shown as a sample (`sample: true`).
 */
export type DefaultWords = Record<'ar' | 'en', Record<NotificationTextField, string>>;

const PRAYER = 'dhuhr';
const asTemplate = (text: string, locale: 'ar' | 'en') => text.replace(FARD_LABELS[locale].prayers[PRAYER], '{prayer}');

function wordsOf(locale: 'ar' | 'en'): Record<NotificationKind, Record<NotificationTextField, string>> {
  const p = NOTIFY_TEXTS[locale];
  const push = TEXTS[locale];
  const ar = locale === 'ar';
  return {
    habit: { title: ar ? 'اسم العادة' : 'The habit’s name', body: push.habitBody('{amount}') },
    periodic: { title: push.kinshipTitle, body: push.kinshipBody(3) },
    evening: { title: p.wirdTitle, body: p.eveningBody },
    unlogged: { title: p.unloggedTitle, body: p.unloggedBody },
    friday: { title: p.fridayTitle, body: p.fridayBody },
    private: { title: 'تذكرة من ذكرى', body: ar ? 'لحظة لنفسك، افتح ذكرى.' : 'A moment for yourself. Open Thekra.' },
    occasion: { title: p.occasionTitle, body: p.occasionBody('{title}') },
    strategy: { title: p.strategyTitle, body: ar ? 'اسم الاستراتيجية' : 'The strategy’s name' },
    intention: { title: p.intentionTitle, body: p.intentionBody },
    fardEarly: { title: asTemplate(p.fardEarlyTitle(PRAYER), locale), body: asTemplate(p.fardEarlyBody(PRAYER), locale) },
    digest: { title: p.wirdTitle, body: p.digestBody(3) },
  };
}

const AR = wordsOf('ar');
const EN = wordsOf('en');

export function defaultWords(kind: NotificationKind): DefaultWords {
  return { ar: AR[kind], en: EN[kind] };
}

/**
 * Library excerpts offered for «أول وقتها» (owner, 2026-12-21: «وَعَجِلْتُ إِلَيْكَ رَبِّ لِتَرْضَىٰ» without the rest of
 * the verse, or texts on hastening to good deeds). Public Quote ids read on production; the words are cut from the
 * stored text by word number (0-based, inclusive), so no verse is typed here. Each needs the owner's approval.
 */
export const EXCERPT_SUGGESTIONS: readonly { kind: NotificationKind; quoteId: string; from: number; to: number }[] = [
  { kind: 'fardEarly', quoteId: 'd3f5db60-59e3-4bd9-abc0-6dd385e9abaf', from: 5, to: 8 }, // طه 84
  { kind: 'fardEarly', quoteId: 'ba6f99f9-4830-4644-ba9b-cba006d3cd1a', from: 0, to: 6 }, // المؤمنون 61
  { kind: 'fardEarly', quoteId: '6969eefc-7f33-404e-91f3-74d7722ab077', from: 5, to: 6 }, // البقرة 148
  { kind: 'fardEarly', quoteId: 'b7d7b1f6-5b0f-4c7e-9e0a-e342ea50e2e9', from: 1, to: 5 }, // آل عمران 133
  { kind: 'fardEarly', quoteId: '2ca01a51-5d1e-4139-9f89-884ba77d2a90', from: 0, to: 4 }, // الحديد 21
];
