import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import { createCustomPeriodic, createPlan, DEFAULT_NOTIFICATION_PREFS, validateRule } from '@thekra/practice-core';
import ar from '../../../messages/ar.json';
import en from '../../../messages/en.json';
import {
  defaultInterval,
  fixedRuleOf,
  INTERVAL_PRESETS,
  intervalDays,
  intervalOf,
  intervalOfRule,
  intervalRule,
  intervalWords,
  isSilentAct,
  lastDoneOn,
  NO_REMINDER_DAYS,
  ruleIntervalWords,
  ruleToSave,
  sameInterval,
  withActMuted,
  type ReminderInterval,
} from './reminder-interval';

const TODAY = '2026-12-11';
const other = (n: number, unit: ReminderInterval['unit']): ReminderInterval => ({ choice: 'other', n, unit });
const own = (id = 'a') => createCustomPeriodic({ id, title: 'زيارة جدتي', rule: { kind: 'everyNDays', n: 30, anchor: TODAY }, slots: ['20:00'], createdOn: TODAY });

describe('interval → rule', () => {
  it('maps the presets to 7, 14, 30 and 91 days from the save day', () => {
    expect(INTERVAL_PRESETS.map((p) => intervalRule(intervalOf(p), TODAY))).toEqual([
      { kind: 'everyNDays', n: 7, anchor: TODAY },
      { kind: 'everyNDays', n: 14, anchor: TODAY },
      { kind: 'everyNDays', n: 30, anchor: TODAY },
      { kind: 'everyNDays', n: 91, anchor: TODAY },
    ]);
  });

  it('maps «مدة أخرى» by its unit and refuses a span outside two days … a year', () => {
    expect(intervalDays(other(3, 'weeks'))).toBe(21);
    expect(intervalDays(other(12, 'months'))).toBe(360);
    expect(intervalDays(other(365, 'days'))).toBe(365);
    expect(intervalDays(other(1, 'days'))).toBeNull();
    expect(intervalDays(other(53, 'weeks'))).toBeNull();
    expect(intervalDays(other(13, 'months'))).toBeNull();
    expect(intervalDays(other(2.5, 'days'))).toBeNull();
  });

  it('keeps a monthly rule for «بلا تذكير», valid for practice-core', () => {
    const rule = intervalRule(intervalOf('none'), TODAY);
    expect(rule).toEqual({ kind: 'everyNDays', n: NO_REMINDER_DAYS, anchor: TODAY });
    expect(validateRule(rule)).toBeNull();
  });

  it('starts an occasion deed with no reminder and the others weekly', () => {
    expect(defaultInterval(true).choice).toBe('none');
    expect(defaultInterval(false).choice).toBe('week');
  });
});

describe('saved rule → interval', () => {
  it('reads presets, months, weeks and days back, a muted act as «بلا تذكير»', () => {
    expect(intervalOfRule({ kind: 'everyNDays', n: 91, anchor: TODAY }, false)?.choice).toBe('threeMonths');
    expect(intervalOfRule({ kind: 'everyNDays', n: 60, anchor: TODAY }, false)).toEqual(other(2, 'months'));
    expect(intervalOfRule({ kind: 'everyNDays', n: 21, anchor: TODAY }, false)).toEqual(other(3, 'weeks'));
    expect(intervalOfRule({ kind: 'everyNDays', n: 10, anchor: TODAY }, false)).toEqual(other(10, 'days'));
    expect(intervalOfRule({ kind: 'everyNDays', n: 30, anchor: TODAY }, true)?.choice).toBe('none');
  });

  it('reads a rule the chips cannot show (the old weekly and monthly forms) as nothing chosen', () => {
    expect(intervalOfRule({ kind: 'weekdays', days: [5] }, false)).toBeNull();
    expect(intervalOfRule({ kind: 'monthlyDay', day: 1 }, false)).toBeNull();
    expect(ruleIntervalWords({ kind: 'weekdays', days: [5] })).toBeNull();
    expect(sameInterval(intervalOf('week'), { choice: 'week', n: 9, unit: 'months' })).toBe(true);
    expect(sameInterval(other(3, 'days'), other(3, 'weeks'))).toBe(false);
  });
});

describe('the rule an edit saves', () => {
  const saved = { kind: 'everyNDays' as const, n: 14, anchor: '2026-01-01' };

  it('keeps the saved rule (and its first day) while the interval is unchanged, and for «بلا تذكير»', () => {
    const initial = intervalOfRule(saved, false);
    expect(ruleToSave({ interval: initial, initial, saved, today: TODAY })).toBe(saved);
    expect(ruleToSave({ interval: intervalOf('none'), initial, saved, today: TODAY })).toBe(saved);
  });

  it('keeps a weekday rule until an interval is chosen, then counts from the save day', () => {
    const weekly = { kind: 'weekdays' as const, days: [5] };
    expect(ruleToSave({ interval: null, initial: null, saved: weekly, today: TODAY })).toBe(weekly);
    expect(ruleToSave({ interval: intervalOf('month'), initial: null, saved: weekly, today: TODAY })).toEqual({ kind: 'everyNDays', n: 30, anchor: TODAY });
    expect(ruleToSave({ interval: other(1, 'days'), initial: null, saved: weekly, today: TODAY })).toBeNull();
  });

  it('keeps a فريضة or a Hijri rule as is', () => {
    const friday = { kind: 'weekdays' as const, days: [5] };
    const hijri = { kind: 'hijriYearly' as const, month: 1, day: 10 };
    expect(fixedRuleOf(true, friday)).toBe(friday);
    expect(fixedRuleOf(false, friday)).toBeNull();
    expect(fixedRuleOf(false, hijri)).toBe(hijri);
  });
});

describe('«بلا تذكير»: silent acts', () => {
  const notify = { mutedPlans: [] as string[], mutedActs: [] as string[] };

  it('is an own act muted by the web switch (plan id) or the app switch (custom:<id>)', () => {
    expect(isSilentAct(own(), notify)).toBe(false);
    expect(isSilentAct(own(), { ...notify, mutedPlans: ['a'] })).toBe(true);
    expect(isSilentAct(own(), { ...notify, mutedActs: ['custom:a'] })).toBe(true);
    const habit = createPlan({ id: 'h', habitKey: 'duha', deedSlug: 'nawafil', title: 'x', unit: 'times', amount: 1, activeDaysPerWeek: 7, slots: ['08:00'], createdOn: TODAY });
    expect(isSilentAct(habit, { ...notify, mutedPlans: ['h'] })).toBe(false);
  });

  it('mutes by plan id and unmutes in both lists', () => {
    expect(withActMuted({ mutedPlans: ['x'], mutedActs: [] }, 'a', true)).toEqual({ mutedPlans: ['x', 'a'], mutedActs: [] });
    expect(withActMuted({ mutedPlans: ['a'], mutedActs: ['custom:a', 'silat'] }, 'a', false)).toEqual({ mutedPlans: [], mutedActs: ['silat'] });
    expect(DEFAULT_NOTIFICATION_PREFS.mutedPlans).toEqual([]);
  });

  it('says the last day it was logged', () => {
    expect(lastDoneOn({ log: {} }, TODAY)).toBeNull();
    expect(lastDoneOn({ log: { '2026-11-01': 1, '2026-12-01': 1, '2026-12-20': 1, '2026-12-05': 0 } }, TODAY)).toBe('2026-12-01');
  });
});

describe('the words agree with the number', () => {
  const format = (messages: typeof ar, locale: string, interval: ReminderInterval) => {
    const t = createTranslator({ locale, messages, namespace: 'practice.periodic.interval' });
    const { key, count } = intervalWords(interval);
    return count === undefined ? t(key as never) : t(key as never, { count, n: String(count) } as never);
  };

  it('in Arabic: two, three to ten, eleven and up', () => {
    expect(format(ar, 'ar', other(2, 'days'))).toBe('كل يومين');
    expect(format(ar, 'ar', other(3, 'days'))).toBe('كل 3 أيام');
    expect(format(ar, 'ar', other(11, 'days'))).toBe('كل 11 يومًا');
    expect(format(ar, 'ar', other(100, 'days'))).toBe('كل 100 يوم');
    expect(format(ar, 'ar', other(2, 'weeks'))).toBe('كل أسبوعين');
    expect(format(ar, 'ar', other(5, 'months'))).toBe('كل 5 أشهر');
    expect(format(ar, 'ar', intervalOf('threeMonths'))).toBe('كل ثلاثة أشهر');
  });

  it('in English', () => {
    expect(format(en as typeof ar, 'en', other(3, 'weeks'))).toBe('every 3 weeks');
  });
});
