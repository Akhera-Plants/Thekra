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
  parseStore,
  serializeStore,
  setDayState,
  setFardTracking,
  setMethodConfig,
  settingsContent,
  updateSettings,
  type Plan,
  type Store,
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

describe('the reason of a «مانع شرعي» day stays on the device', () => {
  const day = '2026-12-20';
  const hers = setDayState(updateSettings(emptyStore(), { gender: 'female' }, NOW), day, 'shari', TODAY, NOW);

  it('sends the date as an excused day, and never the reason: sync, version, export', () => {
    for (const body of [localChanges(hers), localChanges(hers, { includeAcked: true }), exportForSync(hers), settingsContent(hers.settings)]) {
      expect(JSON.stringify(body)).not.toContain('shari');
      expect(JSON.stringify(body)).toContain(day);
    }
    expect(dayStateOn(hers, day).state).toBe('shari');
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
    other = setDayState(updateSettings(other, { hijriOffset: 1 }, at(10)), '2026-12-19', 'travel', TODAY, at(11));
    const back = applyServerChanges(setDayState(hers, '2026-12-19', 'shari', TODAY, NOW), answer(other, at(12)));
    expect(back.settings.hijriOffset).toBe(1);
    expect(dayStateOn(back, day).state).toBe('shari');
    expect(dayStateOn(back, '2026-12-19').state).toBe('travel');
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
