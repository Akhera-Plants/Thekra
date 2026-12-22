/**
 * The owner's decisions of 2026-12-22 (round 10): the legal bar and its privacy, the target 0 of every sin, making up a
 * missed day, the reminders of a day not logged, and the method's numbers.
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  applyServerChanges,
  createPlan,
  dayStateOn,
  dayStatesFor,
  emptyStore,
  excuseOfYesterday,
  exportForSync,
  fardAskedOn,
  isExcused,
  localChanges,
  logSlips,
  newMethod,
  parseStore,
  planFields,
  relapseChoices,
  restartRun,
  serializeStore,
  setDayState,
  setFardTracking,
  setMethodConfig,
  setStep,
  settingsContent,
  stepRange,
  stepStatus,
  updateSettings,
  type Plan,
  type Store,
  validatePlan,
} from '../src/index.js';

const at = (h: number) => `2026-12-22T${String(h).padStart(2, '0')}:00:00.000Z`;
const NOW = at(8);
const TODAY = '2026-12-22';
const store = (...plans: Plan[]): Store => ({ ...emptyStore(), plans });

function habit(id: string, createdOn: string, extra: Partial<Parameters<typeof createPlan>[0]> = {}): Plan {
  return createPlan({ id, deedSlug: 'quran', title: id, unit: 'count', amount: 4, activeDaysPerWeek: 7, slots: ['09:00'], createdOn, ...extra }, NOW);
}

/** What the server answers when it holds exactly what `device` sends. */
const answer = (device: Store, serverTime: string) => {
  const c = localChanges(device, { includeAcked: true });
  return { serverTime, settings: c.settings ?? null, plans: c.plans, logs: c.logs, relatives: c.relatives, contacts: c.contacts };
};

afterEach(() => setMethodConfig(undefined));

describe('the gender and the states of «حال يومي»', () => {
  it('offers «مانع شرعي» to a woman only', () => {
    expect(dayStatesFor({})).toEqual(['normal', 'sick', 'busy', 'travel']);
    expect(dayStatesFor({ gender: 'male' })).toEqual(['normal', 'sick', 'busy', 'travel']);
    expect(dayStatesFor({ gender: 'female' })).toContain('shari');
  });

  it('travels with the settings, last in their content and only when answered', () => {
    const s = updateSettings(emptyStore(), { gender: 'female' }, NOW);
    expect(localChanges(s).settings?.gender).toBe('female');
    expect(settingsContent(s.settings).endsWith('"gender":"female"}')).toBe(true);
    expect(settingsContent({ hijriOffset: 0 })).not.toContain('gender');
    const other = applyServerChanges(emptyStore(), answer(s, at(9)));
    expect(other.settings.gender).toBe('female');
    expect(parseStore(serializeStore(other)).settings.gender).toBe('female');
    const cleared = updateSettings(s, { gender: undefined }, at(10));
    expect(localChanges(cleared).settings?.gender).toBe(null);
    expect(() => updateSettings(s, { gender: 'x' as never }, NOW)).toThrow(RangeError);
  });
});

describe('the reason of an excused day stays on the device', () => {
  const day = '2026-12-20';
  const hers = setDayState(updateSettings(emptyStore(), { gender: 'female' }, NOW), day, 'shari', TODAY, NOW);

  it('sends the date as an excused day, and never the reason: sync, version, export', () => {
    for (const body of [localChanges(hers), localChanges(hers, { includeAcked: true }), exportForSync(hers), settingsContent(hers.settings)]) {
      expect(JSON.stringify(body)).not.toContain('shari');
      expect(JSON.stringify(body)).toContain(day);
    }
    expect(dayStateOn(hers, day).state).toBe('shari');
  });

  it('a day of illness, of travel and of a legal bar send the same body, but for the date', () => {
    const base = store(habit('q', '2026-12-01'));
    const sent = (state: 'sick' | 'travel' | 'shari', on: string) => {
      const s = setDayState(updateSettings(base, { gender: 'female' }, NOW), on, state, TODAY, NOW);
      return [localChanges(s, { includeAcked: true }), exportForSync(s), settingsContent(s.settings)].map((x) => JSON.stringify(x));
    };
    for (const on of [day, TODAY]) {
      expect(sent('sick', on)).toEqual(sent('shari', on));
      expect(sent('travel', on)).toEqual(sent('shari', on));
    }
    expect(sent('sick', day).map((x) => x.replaceAll(day, 'D'))).toEqual(sent('shari', '2026-12-19').map((x) => x.replaceAll('2026-12-19', 'D')));
    expect(sent('sick', day).join()).not.toMatch(/sick|travel|shari/);
    // «انشغالات طارئة» is no excuse: it still travels.
    expect(localChanges(setDayState(base, day, 'busy', TODAY, NOW)).settings?.dayStates).toEqual([{ date: day, state: 'busy' }]);
  });

  it('a reason an older server serves is not shown on another device, and stays on the one that chose it', () => {
    const ill = setDayState(emptyStore(), day, 'sick', TODAY, NOW);
    const body = answer(ill, at(9));
    const older = { ...body, settings: { ...body.settings, dayStates: [{ date: day, state: 'sick' }] } };
    const other = applyServerChanges(emptyStore(), older);
    expect(other.settings.dayStates).toBeUndefined();
    expect(dayStateOn(other, day)).toMatchObject({ excused: true, legacy: true });
    expect(localChanges(other).settings).toBeUndefined();
    const own = applyServerChanges(updateSettings(ill, {}, NOW), older);
    expect(dayStateOn(own, day)).toMatchObject({ state: 'sick', legacy: false });
    expect(localChanges(own).settings).toBeUndefined();
  });

  it('is acknowledged, and keeps the reason after the pull', () => {
    const synced = applyServerChanges(hers, answer(hers, at(9)));
    expect(localChanges(synced).settings).toBeUndefined();
    expect(dayStateOn(synced, day).state).toBe('shari');
  });

  it('keeps the reason of each day still excused when another device changes the settings', () => {
    let other = applyServerChanges(emptyStore(), answer(setDayState(hers, '2026-12-19', 'shari', TODAY, NOW), at(9)));
    expect(isExcused(other, day)).toBe(true);
    expect(other.settings.dayStates).toBeUndefined();
    other = setDayState(updateSettings(other, { hijriOffset: 1 }, at(10)), '2026-12-19', 'busy', TODAY, at(11));
    const back = applyServerChanges(setDayState(hers, '2026-12-19', 'shari', TODAY, NOW), answer(other, at(12)));
    expect(back.settings.hijriOffset).toBe(1);
    expect(dayStateOn(back, day).state).toBe('shari');
    expect(dayStateOn(back, '2026-12-19').state).toBe('busy');
    expect(localChanges(back).settings).toBeUndefined();
    // The other device takes the excuse back: its reason goes with it.
    const freed = applyServerChanges(back, answer(setDayState(other, day, 'normal', TODAY, at(13)), at(14)));
    expect(dayStateOn(freed, day).state).toBe('normal');
    expect(JSON.stringify(freed)).not.toContain('shari');
  });

  it('on a device without the reason nothing speaks of illness or travel', () => {
    const other = applyServerChanges(emptyStore(), answer(hers, at(9)));
    expect(dayStateOn(other, day)).toMatchObject({ excused: true, legacy: true });
    expect(excuseOfYesterday(other, '2026-12-21')).toBe(null);
  });

  it('asks no obligatory prayers on that day', () => {
    const s = setFardTracking(hers, true, NOW);
    expect(fardAskedOn(s, day)).toBe(false);
    expect(fardAskedOn(s, TODAY)).toBe(true);
    expect(fardAskedOn(hers, TODAY)).toBe(false);
  });
});

describe('the target of every sin is 0; the middle step is the member\'s own', () => {
  const sin = (current: number): Plan =>
    createPlan(
      { id: 's', deedSlug: 'sidq', title: 's', unit: 'slips', amount: 1, activeDaysPerWeek: 7, slots: ['21:00'], createdOn: '2026-12-01', method: newMethod('2026-12-01', { current, target: 0 }) },
      NOW,
    );

  it('starts with no step, and offers one below what the member does now', () => {
    expect(stepStatus(sin(10), TODAY)).toBe(null);
    expect(stepRange(sin(10))).toEqual({ min: 1, max: 9 });
    expect(stepRange(sin(1))).toBe(null);
    // The days he entered count too, not only what he said at the start.
    expect(stepRange(logSlips(sin(0), TODAY, 5, TODAY, NOW))).toEqual({ min: 1, max: 4 });
    expect(stepRange(habit('q', '2026-12-01'))).toBe(null);
  });

  it('takes the number and an optional length, then asks whether he goes down', () => {
    const open = setStep(sin(10), 6, TODAY, undefined, NOW);
    expect(stepStatus(open, TODAY)).toEqual({ target: 6, until: null, daysLeft: null, due: false, next: 3 });
    const timed = setStep(sin(10), 6, TODAY, 14, NOW);
    expect(validatePlan(timed)).toBe(null);
    expect(stepStatus(timed, TODAY)).toMatchObject({ until: '2027-01-04', daysLeft: 14, due: false });
    expect(stepStatus(timed, '2027-01-04')).toMatchObject({ daysLeft: 1, due: false });
    expect(stepStatus(timed, '2027-01-05')).toMatchObject({ daysLeft: 0, due: true });
    const lower = setStep(timed, 3, '2027-01-05', 7, NOW);
    expect(stepStatus(lower, '2027-01-05')).toMatchObject({ target: 3, until: '2027-01-11', next: 1 });
    const left = setStep(lower, 0, '2027-01-08', undefined, NOW);
    expect(stepStatus(left, '2027-01-08')).toBe(null);
    expect(left.method).not.toHaveProperty('stepUntil');
    // Staying on the same step for another length is allowed too.
    expect(stepStatus(setStep(timed, 6, '2027-01-05', 7, NOW), '2027-01-05')?.due).toBe(false);
  });

  it('refuses a number that is no step', () => {
    for (const bad of [10, 11, -1, 1.5]) expect(() => setStep(sin(10), bad, TODAY, undefined, NOW)).toThrow(RangeError);
    expect(() => setStep(sin(10), 6, TODAY, 0, NOW)).toThrow(RangeError);
    expect(() => setStep(habit('q', '2026-12-01'), 1, TODAY, undefined, NOW)).toThrow(RangeError);
  });

  it('travels with the plan, and a restart without a step ends the old one', () => {
    const timed = setStep(sin(10), 6, TODAY, 14, NOW);
    expect(planFields(timed).method).toMatchObject({ target: 6, stepUntil: '2027-01-04' });
    const other = applyServerChanges(emptyStore(), answer(store(timed), at(9)));
    expect(other.plans[0]?.method?.stepUntil).toBe('2027-01-04');
    expect(relapseChoices(sin(10))).toEqual([5, 4, 3, 2]);
    expect(restartRun(timed, '2027-01-10', { cause: 'relapse', target: 0 }, NOW).method).not.toHaveProperty('stepUntil');
    expect(restartRun(timed, '2027-01-10', { cause: 'relapse', target: 4, stepDays: 10 }, NOW).method).toMatchObject({ target: 4, stepUntil: '2027-01-19' });
  });
});
