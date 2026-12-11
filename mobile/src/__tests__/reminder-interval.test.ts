/**
 * «نذكّرك به» of the «عمل دوري» form (reminder-interval.ts): each interval maps to an existing `everyNDays` rule
 * counted from the save day, a saved rule reads back as its interval, an edit keeps its rule until the interval
 * changes, «بلا تذكير» keeps a monthly rule, and the Arabic words agree with the number.
 */

import i18next from 'i18next';
import { CUSTOM_PERIODIC_KEY, createCustomPeriodic, periodicActKeyOf, validateRule } from '@thekra/practice-core';
import ar from '../lib/i18n/ar.json';
import en from '../lib/i18n/en.json';
import {
  defaultInterval,
  intervalDays,
  intervalOf,
  intervalOfRule,
  intervalRule,
  intervalWords,
  INTERVAL_PRESETS,
  isSilentAct,
  lastDoneOn,
  NO_REMINDER_DAYS,
  ruleIntervalWords,
  ruleToSave,
  sameInterval,
  type ReminderInterval,
} from '../lib/practice/reminder-interval';

const TODAY = '2026-12-11';
const other = (n: number, unit: ReminderInterval['unit']): ReminderInterval => ({ choice: 'other', n, unit });

describe('interval → rule', () => {
  it('maps the presets to 7, 14, 30 and 91 days from the save day', () => {
    expect(INTERVAL_PRESETS.map((p) => intervalRule(intervalOf(p), TODAY))).toEqual([
      { kind: 'everyNDays', n: 7, anchor: TODAY },
      { kind: 'everyNDays', n: 14, anchor: TODAY },
      { kind: 'everyNDays', n: 30, anchor: TODAY },
      { kind: 'everyNDays', n: 91, anchor: TODAY },
    ]);
  });

  it('maps «مدة أخرى» by its unit (a month is 30 days)', () => {
    expect(intervalDays(other(3, 'days'))).toBe(3);
    expect(intervalDays(other(3, 'weeks'))).toBe(21);
    expect(intervalDays(other(4, 'months'))).toBe(120);
    expect(intervalDays(other(365, 'days'))).toBe(365);
    expect(intervalDays(other(12, 'months'))).toBe(360);
  });

  it('refuses a number out of 2…365 or a span over a year', () => {
    expect(intervalDays(other(1, 'days'))).toBeNull();
    expect(intervalDays(other(0, 'weeks'))).toBeNull();
    expect(intervalDays(other(366, 'days'))).toBeNull();
    expect(intervalDays(other(53, 'weeks'))).toBeNull();
    expect(intervalDays(other(13, 'months'))).toBeNull();
    expect(intervalDays(other(2.5, 'days'))).toBeNull();
    expect(intervalRule(other(13, 'months'), TODAY)).toBeNull();
  });

  it('keeps a monthly rule for «بلا تذكير», valid for practice-core', () => {
    const rule = intervalRule(intervalOf('none'), TODAY);
    expect(rule).toEqual({ kind: 'everyNDays', n: NO_REMINDER_DAYS, anchor: TODAY });
    expect(validateRule(rule)).toBeNull();
    expect(() => createCustomPeriodic({ id: 'a', title: 'عيادة المريض', rule: rule!, slots: ['20:00'], createdOn: TODAY })).not.toThrow();
  });

  it('starts an occasion deed with no reminder and the others weekly', () => {
    expect(defaultInterval(true).choice).toBe('none');
    expect(defaultInterval(false).choice).toBe('week');
    expect(defaultInterval(false, true).choice).toBe('month');
    expect(defaultInterval(true, true).choice).toBe('none');
  });
});

describe('saved rule → interval', () => {
  it('reads presets, months, weeks and days back', () => {
    expect(intervalOfRule({ kind: 'everyNDays', n: 14, anchor: TODAY }, false)?.choice).toBe('twoWeeks');
    expect(intervalOfRule({ kind: 'everyNDays', n: 91, anchor: TODAY }, false)?.choice).toBe('threeMonths');
    expect(intervalOfRule({ kind: 'everyNDays', n: 60, anchor: TODAY }, false)).toEqual(other(2, 'months'));
    expect(intervalOfRule({ kind: 'everyNDays', n: 21, anchor: TODAY }, false)).toEqual(other(3, 'weeks'));
    expect(intervalOfRule({ kind: 'everyNDays', n: 10, anchor: TODAY }, false)).toEqual(other(10, 'days'));
  });

  it('reads a muted act as «بلا تذكير», and a rule the chips cannot show as null', () => {
    expect(intervalOfRule({ kind: 'everyNDays', n: 30, anchor: TODAY }, true)?.choice).toBe('none');
    expect(intervalOfRule({ kind: 'weekdays', days: [5] }, false)).toBeNull();
    expect(intervalOfRule({ kind: 'monthlyDay', day: 1 }, false)).toBeNull();
    expect(intervalOfRule({ kind: 'everyNDays', n: 400, anchor: TODAY }, false)).toBeNull();
    expect(intervalOfRule(undefined, false)).toBeNull();
  });

  it('compares «مدة أخرى» by number and unit', () => {
    expect(sameInterval(other(3, 'days'), other(3, 'days'))).toBe(true);
    expect(sameInterval(other(3, 'days'), other(3, 'weeks'))).toBe(false);
    expect(sameInterval(intervalOf('week'), { choice: 'week', n: 9, unit: 'months' })).toBe(true);
    expect(sameInterval(null, null)).toBe(true);
    expect(sameInterval(null, intervalOf('week'))).toBe(false);
  });
});

describe('the rule an edit saves', () => {
  const saved = { kind: 'everyNDays' as const, n: 14, anchor: '2026-01-01' };

  it('keeps the saved rule (and its first day) while the interval is unchanged', () => {
    const initial = intervalOfRule(saved, false);
    expect(ruleToSave({ interval: initial, initial, saved, today: TODAY })).toBe(saved);
  });

  it('keeps a rule the chips cannot show until an interval is chosen', () => {
    const weekly = { kind: 'weekdays' as const, days: [5] };
    expect(ruleToSave({ interval: null, initial: null, saved: weekly, today: TODAY })).toBe(weekly);
    expect(ruleToSave({ interval: intervalOf('month'), initial: null, saved: weekly, today: TODAY })).toEqual({ kind: 'everyNDays', n: 30, anchor: TODAY });
  });

  it('keeps the saved rule for «بلا تذكير» (only the reminders are muted)', () => {
    expect(ruleToSave({ interval: intervalOf('none'), initial: intervalOfRule(saved, false), saved, today: TODAY })).toBe(saved);
  });

  it('counts a changed interval from the save day, and refuses an invalid one', () => {
    const initial = intervalOfRule(saved, false);
    expect(ruleToSave({ interval: intervalOf('threeMonths'), initial, saved, today: TODAY })).toEqual({ kind: 'everyNDays', n: 91, anchor: TODAY });
    expect(ruleToSave({ interval: other(1, 'days'), initial, saved, today: TODAY })).toBeNull();
  });

  it('builds a new act from the interval', () => {
    expect(ruleToSave({ interval: defaultInterval(false), initial: defaultInterval(false), saved: undefined, today: TODAY })).toEqual({ kind: 'everyNDays', n: 7, anchor: TODAY });
    expect(ruleToSave({ interval: null, initial: null, saved: undefined, today: TODAY })).toBeNull();
  });
});

describe('interval words', () => {
  const i18n = i18next.createInstance();
  beforeAll(async () => {
    await i18n.init({ resources: { ar: { translation: ar }, en: { translation: en } }, lng: 'ar', interpolation: { escapeValue: false }, compatibilityJSON: 'v4' });
  });
  const say = (lng: 'ar' | 'en', interval: ReminderInterval) => {
    const w = intervalWords(interval);
    return i18n.getFixedT(lng)(w.key, w.count === undefined ? undefined : { count: w.count });
  };

  it('names the presets', () => {
    expect(say('ar', intervalOf('twoWeeks'))).toBe('كل أسبوعين');
    expect(say('ar', intervalOf('threeMonths'))).toBe('كل ثلاثة أشهر');
    expect(say('ar', intervalOf('none'))).toBe('بلا تذكير');
  });

  it('agrees with the number in Arabic', () => {
    expect(say('ar', other(2, 'days'))).toBe('كل يومين');
    expect(say('ar', other(3, 'days'))).toBe('كل 3 أيام');
    expect(say('ar', other(10, 'days'))).toBe('كل 10 أيام');
    expect(say('ar', other(11, 'days'))).toBe('كل 11 يومًا');
    expect(say('ar', other(100, 'days'))).toBe('كل 100 يوم');
    expect(say('ar', other(2, 'weeks'))).toBe('كل أسبوعين');
    expect(say('ar', other(3, 'weeks'))).toBe('كل 3 أسابيع');
    expect(say('ar', other(11, 'weeks'))).toBe('كل 11 أسبوعًا');
    expect(say('ar', other(2, 'months'))).toBe('كل شهرين');
    expect(say('ar', other(3, 'months'))).toBe('كل 3 أشهر');
    expect(say('ar', other(11, 'months'))).toBe('كل 11 شهرًا');
  });

  it('says it in English', () => {
    expect(say('en', other(3, 'weeks'))).toBe('every 3 weeks');
    expect(say('en', intervalOf('month'))).toBe('Every month');
  });
});

describe('an act saved «بلا تذكير»', () => {
  const own = createCustomPeriodic({ id: 'own-1', title: 'عيادة المريض', rule: { kind: 'everyNDays', n: 30, anchor: TODAY }, slots: ['20:00'], createdOn: TODAY });

  it('is read from its act switch, the way the form saves it', () => {
    expect(own.habitKey).toBe(CUSTOM_PERIODIC_KEY);
    expect(isSilentAct(own, [periodicActKeyOf(own) ?? ''])).toBe(true);
    expect(isSilentAct(own, [])).toBe(false);
    expect(isSilentAct(own, ['custom:other', own.id])).toBe(false);
  });

  it('is only ever a member’s own act (a catalog act muted in «التنبيهات» keeps its due dates)', () => {
    expect(isSilentAct({ id: 'p2', habitKey: 'white-days' }, ['white-days', 'custom:p2', 'p2'])).toBe(false);
  });

  it('shows the last day it was logged, never a future or cleared day', () => {
    expect(lastDoneOn({ log: {} }, TODAY)).toBeNull();
    expect(lastDoneOn({ log: { '2026-11-02': 1, '2026-12-01': 1, '2026-12-05': 0, '2026-12-20': 1 } }, TODAY)).toBe('2026-12-01');
  });
});

describe('a saved rule in interval words', () => {
  it('reads a month as «كل شهر» and other intervals by their unit', () => {
    expect(ruleIntervalWords({ kind: 'everyNDays', n: 30, anchor: TODAY })).toEqual({ key: 'homeLayout.interval.choices.month' });
    expect(ruleIntervalWords({ kind: 'everyNDays', n: 3, anchor: TODAY })).toEqual({ key: 'homeLayout.interval.every.days', count: 3 });
  });

  it('leaves other rules to their own words', () => {
    expect(ruleIntervalWords({ kind: 'weekdays', days: [5] })).toBeNull();
    expect(ruleIntervalWords(undefined)).toBeNull();
  });
});
