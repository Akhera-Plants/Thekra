import { fillNotificationText, type NotificationKind, type NotificationTextField } from '@thekra/practice-core';
import type { AdminNotificationKindDto, NotificationWordsDto, QuoteDto } from '@/lib/types/api';

/** «مراجعة التنبيهات»: the kinds in the order of «التنبيهات» in the apps (habits, people, heart, strategies), digest last. */
export const NOTIFICATION_KIND_ORDER: readonly NotificationKind[] = [
  'fardEarly',
  'habit',
  'private',
  'periodic',
  'occasion',
  'intention',
  'evening',
  'unlogged',
  'friday',
  'strategy',
  'digest',
];

/** Sample values for the placeholders in a preview. */
const SAMPLE_VARS: Record<'ar' | 'en', Record<string, string>> = {
  ar: { prayer: 'الظهر', amount: 'صفحتان', title: 'يوم عرفة' },
  en: { prayer: 'Dhuhr', amount: '2 pages', title: 'The Day of Arafah' },
};

export type TNotificationLocale = 'ar' | 'en';

export const wordsKey = (field: NotificationTextField, locale: TNotificationLocale) =>
  `${field}${locale === 'ar' ? 'Ar' : 'En'}` as 'titleAr' | 'bodyAr' | 'titleEn' | 'bodyEn';

/**
 * A notification as a phone shows it: each field the kind lets the desk write comes from `words` (or the built-in
 * words when empty), the others from the built-in sample; placeholders take sample values, `{quote}` the excerpt.
 */
export function previewOf(
  kind: AdminNotificationKindDto,
  words: NotificationWordsDto | null,
  quote: string | null,
  locale: TNotificationLocale,
): Record<NotificationTextField, string> {
  const vars = { ...SAMPLE_VARS[locale], ...(quote ? { quote } : {}) };
  const field = (name: NotificationTextField) => {
    const own = kind.rule.fields.includes(name) ? words?.[wordsKey(name, locale)] : undefined;
    return fillNotificationText(own?.trim() ? own : kind.defaults[locale][name], vars);
  };
  return { title: field('title'), body: field('body') };
}

/** The built-in words of the fields the desk may write: what «اعتمده كما هو» approves. */
export function builtInWords(kind: AdminNotificationKindDto): NotificationWordsDto {
  const out: NotificationWordsDto = {};
  for (const field of kind.rule.fields) {
    out[wordsKey(field, 'ar')] = kind.defaults.ar[field];
    out[wordsKey(field, 'en')] = kind.defaults.en[field];
  }
  return out;
}

/** Words `from`…`to` (inclusive) cut from the text itself, as the server checks it: letter for letter. */
export function excerptOf(text: string, from: number, to: number): string {
  const words = [...text.matchAll(/\S+/g)];
  const [a, b] = from <= to ? [from, to] : [to, from];
  const first = words[a];
  const last = words[b];
  if (!first || !last) return '';
  return text.slice(first.index, (last.index ?? 0) + last[0].length);
}

/** Texts waiting for the owner across every kind. */
export function waitingCount(kinds: readonly AdminNotificationKindDto[]): number {
  return kinds.reduce((sum, kind) => sum + kind.texts.filter((text) => text.draft !== null).length, 0);
}

/** `{quote}` as the server writes it out (notification-texts.service `renderQuote`), for the editor's preview. */
export function quoteLine(quote: Pick<QuoteDto, 'type' | 'quran'>, excerpt: string): string {
  const sura = quote.quran?.surahNameAr;
  const ayah = quote.quran?.ayahNumber;
  return quote.type === 'QURAN_VERSE' && sura && ayah ? `﴿${excerpt}﴾ [${sura}: ${ayah}]` : `«${excerpt}»`;
}
