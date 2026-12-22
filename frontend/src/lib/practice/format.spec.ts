import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import { QUIET_END, QUIET_START } from '@thekra/practice-core';
import ar from '../../../messages/ar.json';
import en from '../../../messages/en.json';
import { formatClock, formatGregorianFrom, fromClock12, toClock12 } from './format';

describe('12-hour clock', () => {
  it('reads a stored time on a 12-hour clock', () => {
    expect(toClock12('00:05')).toEqual({ hour: 12, minute: 5, pm: false });
    expect(toClock12('10:00')).toEqual({ hour: 10, minute: 0, pm: false });
    expect(toClock12('12:30')).toEqual({ hour: 12, minute: 30, pm: true });
    expect(toClock12('23:55')).toEqual({ hour: 11, minute: 55, pm: true });
  });

  it('writes it back as the stored 24-hour time', () => {
    expect(fromClock12(12, 5, false)).toBe('00:05');
    expect(fromClock12(10, 0, false)).toBe('10:00');
    expect(fromClock12(12, 30, true)).toBe('12:30');
    expect(fromClock12(11, 55, true)).toBe('23:55');
  });
});

describe('one clock for every screen (و23)', () => {
  it('writes a stored time with ص/م, not as 24-hour text', () => {
    const ar = { am: 'ص', pm: 'م' };
    expect(formatClock('06:00', ar)).toBe('6:00 ص');
    expect(formatClock('21:00', ar)).toBe('9:00 م');
    expect(formatClock('00:05', ar)).toBe('12:05 ص');
    expect(formatClock('12:30', { am: 'AM', pm: 'PM' })).toBe('12:30 PM');
  });
});

describe('a far date names its year (و13)', () => {
  it('adds the year only when the date is outside this year', () => {
    expect(formatGregorianFrom('2032-06-12', '2026-12-22', 'ar')).toBe('12 يونيو 2032');
    expect(formatGregorianFrom('2026-12-30', '2026-12-22', 'ar')).toBe('30 ديسمبر');
    expect(formatGregorianFrom('2027-01-03', '2026-12-22', 'en')).toBe('3 January 2027');
  });
});

describe('the quiet hours line reads the hours practice-core keeps', () => {
  it('writes QUIET_START and QUIET_END on the clock every screen uses, in both languages', () => {
    for (const [locale, messages] of [['ar', ar], ['en', en]] as const) {
      const t = createTranslator({ locale, messages, namespace: 'practice' });
      const clock = (time: string) => formatClock(time, { am: t('timeField.am'), pm: t('timeField.pm') });
      const line = t('notify.quiet', { from: clock(QUIET_START), to: clock(QUIET_END) });
      expect(line).toContain(clock(QUIET_START));
      expect(line).toContain(clock(QUIET_END));
      expect(line).not.toContain(QUIET_START);
      expect(line).not.toContain(QUIET_END);
    }
    expect(createTranslator({ locale: 'ar', messages: ar, namespace: 'practice.notify' })('quiet', { from: '11:00 م', to: '5:00 ص' })).toContain(
      'من 11:00 م إلى 5:00 ص',
    );
  });
});
