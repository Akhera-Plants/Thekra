import { describe, expect, it } from 'vitest';
import { emptyStore, logQada, qadaLeftByPrayer, qadaPlanFromLeft, qadaProgress, setQadaPlan, splitAmongPrayers, validateQadaPlan, type QadaPlan, type Store } from '../src/index.js';

const TODAY = '2026-12-21';
const NOW = '2026-12-21T08:00:00.000Z';
const none = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 };

function withPlan(owed: Partial<QadaPlan['owed']>): Store {
  return setQadaPlan(emptyStore(), { owed: { ...none, any: 0, ...owed }, perDay: 5, startedOn: '2026-12-01' }, NOW);
}

describe('«قضاء الصلوات», one counter per prayer (owner round 8)', () => {
  it('splits a total evenly, the remainder to the first prayers', () => {
    expect(splitAmongPrayers(12)).toEqual({ fajr: 3, dhuhr: 3, asr: 2, maghrib: 2, isha: 2 });
    expect(splitAmongPrayers(0)).toEqual(none);
  });

  it('a make-up lowers its own prayer only; a finished prayer is at 0', () => {
    let s = withPlan({ fajr: 2, asr: 4 });
    s = logQada(s, { date: TODAY, prayer: 'fajr', add: 2, today: TODAY }, NOW);
    s = logQada(s, { date: TODAY, prayer: 'asr', add: 1, today: TODAY }, NOW);
    const { left, unassigned } = qadaLeftByPrayer(qadaProgress(s, TODAY)!);
    expect(left).toEqual({ ...none, fajr: 0, asr: 3 });
    expect(unassigned).toBe(0);
  });

  it('an older total plan is split without losing a prayer, and what was made up against it stays done', () => {
    let s = withPlan({ any: 20 });
    s = logQada(s, { date: TODAY, prayer: 'any', add: 5, today: TODAY }, NOW);
    const before = qadaProgress(s, TODAY)!;
    const { unassigned } = qadaLeftByPrayer(before);
    expect(unassigned).toBe(15);
    const plan = qadaPlanFromLeft(splitAmongPrayers(unassigned), 5, '2026-12-01', before);
    expect(validateQadaPlan(plan)).toBeNull();
    const after = qadaProgress(setQadaPlan(s, plan, NOW), TODAY)!;
    expect(after.owedTotal).toBe(20);
    expect(after.doneTotal).toBe(5);
    expect(qadaLeftByPrayer(after).unassigned).toBe(0);
    expect(Object.values(qadaLeftByPrayer(after).left).reduce((a, b) => a + b, 0)).toBe(15);
  });

  it('editing what is left keeps what each prayer made up', () => {
    let s = withPlan({ dhuhr: 10 });
    s = logQada(s, { date: TODAY, prayer: 'dhuhr', add: 4, today: TODAY }, NOW);
    const plan = qadaPlanFromLeft({ ...none, dhuhr: 3, isha: 2 }, 5, '2026-12-01', qadaProgress(s, TODAY));
    expect(plan.owed).toEqual({ ...none, dhuhr: 7, isha: 2, any: 0 });
  });
});
