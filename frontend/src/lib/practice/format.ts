/** Dates for the practice pages: Western digits in both languages (content rule §3.7). */
import { parseDate, type LocalDate } from '@thekra/practice-core';

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(locale: 'ar' | 'en', withWeekday: boolean, withYear = withWeekday): Intl.DateTimeFormat {
  const key = `${locale}-${withWeekday}-${withYear}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
      weekday: withWeekday ? 'long' : undefined,
      day: 'numeric',
      month: 'long',
      year: withYear ? 'numeric' : undefined,
      // The instant is noon UTC of the wanted day; formatting it in UTC keeps the day on every device.
      timeZone: 'UTC',
    });
    formatters.set(key, f);
  }
  return f;
}

/** «الأربعاء 28 أكتوبر 2026» / "Wednesday 28 October 2026" (with weekday), or «28 أكتوبر» / "28 October". */
export function formatGregorian(date: LocalDate, locale: 'ar' | 'en', withWeekday = false): string {
  const { year, month, day } = parseDate(date);
  return formatter(locale, withWeekday).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

/**
 * A date that may lie years ahead (when «قضاء الصلوات» ends): «12 يونيو» within this year, «12 يونيو 2032» outside it
 * (round 9, و13).
 */
export function formatGregorianFrom(date: LocalDate, today: LocalDate, locale: 'ar' | 'en'): string {
  const { year, month, day } = parseDate(date);
  const withYear = year !== parseDate(today).year;
  return formatter(locale, false, withYear).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>();

/** An instant (ISO) in the device's time zone: «28 أكتوبر، 18:05» / "28 October, 18:05". */
export function formatDateTime(iso: string, locale: 'ar' | 'en'): string {
  let f = dateTimeFormatters.get(locale);
  if (!f) {
    f = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    dateTimeFormatters.set(locale, f);
  }
  return f.format(new Date(iso));
}

const partFormatters = new Map<string, Intl.DateTimeFormat>();

function partFormatter(locale: 'ar' | 'en', kind: 'month' | 'weekday'): Intl.DateTimeFormat {
  const key = `${locale}-${kind}`;
  let f = partFormatters.get(key);
  if (!f) {
    const options: Intl.DateTimeFormatOptions =
      kind === 'month' ? { month: 'long', year: 'numeric' } : { weekday: locale === 'ar' ? 'narrow' : 'short' };
    f = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { ...options, timeZone: 'UTC' });
    partFormatters.set(key, f);
  }
  return f;
}

/** «أكتوبر 2026» / "October 2026". */
export function formatMonth(year: number, month: number, locale: 'ar' | 'en'): string {
  return partFormatter(locale, 'month').format(new Date(Date.UTC(year, month - 1, 15, 12)));
}

/** The weekday's short form for a week strip or a month header: «خ» / "Thu". */
export function formatWeekdayShort(date: LocalDate, locale: 'ar' | 'en'): string {
  const { year, month, day } = parseDate(date);
  return partFormatter(locale, 'weekday').format(new Date(Date.UTC(year, month - 1, day, 12)));
}

/** A stored 24-hour «HH:MM» on a 12-hour clock: «13:05» → 1, 5, after noon. */
export function toClock12(time: string): { hour: number; minute: number; pm: boolean } {
  const [h, m] = time.split(':').map(Number) as [number, number];
  return { hour: h % 12 || 12, minute: m, pm: h >= 12 };
}

/** A stored «HH:MM» as every screen reads it (round 9, و23): «6:00 ص» / "6:00 AM", Western digits. */
export function formatClock(time: string, labels: { am: string; pm: string }): string {
  const { hour, minute, pm } = toClock12(time);
  return `${hour}:${String(minute).padStart(2, '0')} ${pm ? labels.pm : labels.am}`;
}

/** Back to the stored 24-hour «HH:MM»: 12 before noon is 00, 12 after noon is 12. */
export function fromClock12(hour: number, minute: number, pm: boolean): string {
  return `${String((hour % 12) + (pm ? 12 : 0)).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
