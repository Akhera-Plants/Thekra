import { describe, expect, it } from 'vitest';
import { fromClock12, toClock12 } from './format';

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
