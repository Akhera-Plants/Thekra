import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import { createPlan, logForDay, type Plan } from '@thekra/practice-core';
import { hasFullWeek, weeklyCommitment } from './commitment';
import ar from '../../../messages/ar.json';
import en from '../../../messages/en.json';

const TODAY = '2026-11-02';

function plan(id: string, createdOn: string): Plan {
  return createPlan({ id, deedSlug: 'quran', title: 'ورد', unit: 'minutes', amount: 5, activeDaysPerWeek: 7, slots: ['06:00'], createdOn });
}

function logged(p: Plan, days: string[]): Plan {
  return days.reduce((acc, d) => logForDay(acc, d, 5, d), p);
}

function lastDays(n: number, from = TODAY): string[] {
  const out: string[] = [];
  const base = new Date(`${from}T00:00:00Z`).getTime();
  for (let i = 1; i <= n; i++) out.push(new Date(base - i * 86_400_000).toISOString().slice(0, 10));
  return out;
}

describe('commitment', () => {
  it('gives eight weekly bars, null before the habit began', () => {
    const p = logged(plan('a', '2026-10-20'), lastDays(5));
    const bars = weeklyCommitment(p, TODAY);
    expect(bars).toHaveLength(8);
    expect(bars[7]?.to).toBe(TODAY);
    expect(bars[0]?.ratio).toBeNull();
    expect(bars[7]?.ratio).toBeCloseTo(5 / 7);
  });

  it('counts a heavy day as done, as «نسبة الالتزام» does', () => {
    const p = logged(plan('a', '2026-10-20'), lastDays(3));
    const heavy = lastDays(5).slice(3);
    expect(weeklyCommitment(p, TODAY)[7]?.ratio).toBeCloseTo(3 / 7);
    expect(weeklyCommitment(p, TODAY, heavy)[7]?.ratio).toBeCloseTo(5 / 7);
    // A heavy day that was also logged counts once.
    expect(weeklyCommitment(p, TODAY, lastDays(2))[7]?.ratio).toBeCloseTo(3 / 7);
  });
});

describe('hasFullWeek (و11)', () => {
  it('waits for the first whole week of the habit', () => {
    expect(hasFullWeek(plan('a', TODAY), TODAY)).toBe(false);
    expect(hasFullWeek(plan('b', '2026-10-28'), TODAY)).toBe(false);
    expect(hasFullWeek(plan('c', '2026-10-27'), TODAY)).toBe(true);
  });

  it('never comes for people’s rights, which have no share', () => {
    expect(hasFullWeek({ createdOn: '2026-01-01', unit: 'slips', deedSlug: 'hifz-al-lisan' }, TODAY)).toBe(false);
  });
});

describe('commitment chart scale label (round 9, ر2)', () => {
  const weeksAgo = (messages: typeof ar, locale: string, count: number) =>
    createTranslator({ locale, messages, namespace: 'practice.progress.chart' })('weeksAgo', { count, n: String(count) });

  it('reads as Arabic dual and plural, never «قبل 2 أسابيع»', () => {
    expect(weeksAgo(ar, 'ar', 1)).toBe('قبل أسبوع');
    expect(weeksAgo(ar, 'ar', 2)).toBe('قبل أسبوعين');
    expect(weeksAgo(ar, 'ar', 3)).toBe('قبل 3 أسابيع');
    expect(weeksAgo(ar, 'ar', 8)).toBe('قبل 8 أسابيع');
  });

  it('reads «a week ago» in English for one week', () => {
    expect(weeksAgo(en, 'en', 1)).toBe('a week ago');
    expect(weeksAgo(en, 'en', 2)).toBe('2 weeks ago');
  });
});
