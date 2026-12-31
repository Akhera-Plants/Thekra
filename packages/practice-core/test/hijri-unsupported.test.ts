/** Round 9, W2-9 (ش-15): on a runtime without Umm al-Qura a Hijri habit is not asked (a wrong date is worse than none). */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/hijri.js', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/hijri.js')>();
  return {
    ...real,
    isHijriSupported: () => false,
    toHijri: () => {
      throw new Error('This runtime does not support the islamic-umalqura calendar');
    },
  };
});

const { createPlan, isPlanDueOn } = await import('../src/index.js');

describe('a Hijri rule the runtime cannot evaluate', () => {
  const plan = (rule: Parameters<typeof createPlan>[0]['rule']) =>
    createPlan({ id: 'p', deedSlug: 'siyam', title: 'p', unit: 'times', amount: 1, activeDaysPerWeek: 7, slots: ['09:00'], createdOn: '2026-12-01', rule }, '2026-12-22T08:00:00.000Z');

  it('is not due; a weekday rule still is', () => {
    expect(isPlanDueOn(plan({ kind: 'hijriMonthDays', days: [13, 14, 15] }), '2026-12-22')).toBe(false);
    expect(isPlanDueOn(plan({ kind: 'weekdays', days: [2] }), '2026-12-22')).toBe(true);
  });
});
