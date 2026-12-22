import { describe, expect, it } from 'vitest';
import {
  addDays,
  adoptMethodAll,
  checkIn,
  emptyStore,
  gardenBeds,
  limitBlock,
  limits,
  mergePrograms,
  parseStore,
  programDay,
  programRunStatus,
  restartProgramRun,
  serializeStore,
  startProgram,
  validateProgram,
  type CheckInState,
  type SinProgram,
  type Store,
} from '../src/index.js';

const START = '2026-10-01';
const UPDATE = '2026-12-01';
const NOW = '2026-12-21T08:00:00.000Z';

function program(slug = 'ghiba', startedOn = START): SinProgram {
  return startProgram({ sinSlug: slug, category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn }, NOW);
}

function withDays(p: SinProgram, from: string, states: CheckInState[]): SinProgram {
  return states.reduce((out, state, i) => checkIn(out, addDays(from, i), state, undefined, NOW), p);
}

const store = (programs: SinProgram[]): Store => ({ ...emptyStore(), programs });
const adopted = (p: SinProgram, today = UPDATE) => adoptMethodAll(store([p]), today).programs[0] as SinProgram;

describe('«تخفّف» programs and the method', () => {
  it('a running program takes the method once: judged from the update day, counted from its start', () => {
    const p = adopted(program());
    expect(p.method).toEqual({ from: UPDATE, runFrom: START });
    expect(adoptMethodAll(store([p]), '2026-12-10').programs[0]).toBe(p);
    expect(validateProgram(p)).toBeNull();
  });

  it('both «زللتُ» states are slips, every other state is kept, and an empty day waits through the grace days', () => {
    const today = '2026-12-20';
    let p = adopted(program());
    p = withDays(p, '2026-12-10', ['held', 'weak', 'fell_repented']);
    p = withDays(p, '2026-12-13', ['fell_unrepented', 'caught']);
    expect(programDay(p, '2026-12-10', today)).toBe('kept');
    expect(programDay(p, '2026-12-11', today)).toBe('kept');
    expect(programDay(p, '2026-12-12', today)).toBe('slip');
    expect(programDay(p, '2026-12-13', today)).toBe('slip');
    expect(programDay(p, '2026-12-14', today)).toBe('kept');
    expect(programDay(p, '2026-12-19', today)).toBe('open');
    expect(programDay(p, '2026-12-05', today)).toBe('slip');
  });

  it('no relapse back in time: a fall before the update day is not judged, kept days still count', () => {
    let p = program();
    p = withDays(p, START, Array<CheckInState>(30).fill('held'));
    p = withDays(p, '2026-11-01', ['fell_repented', 'fell_repented', 'fell_repented']);
    p = adopted(p);
    p = withDays(p, UPDATE, ['held']);
    const status = programRunStatus(p, UPDATE);
    expect(status?.relapse).toBeNull();
    expect(status?.performed).toBe(31);
    expect(status?.milestone.reached).toBe(30);
  });

  it('three slip days in a row are a relapse; a new count archives the old one with its kept days', () => {
    let p = adopted(program(), START);
    p = withDays(p, START, ['held', 'held', 'fell_repented', 'fell_repented', 'fell_repented']);
    const today = addDays(START, 4);
    expect(programRunStatus(p, today)?.relapse).toEqual({ on: today, cause: 'consecutive' });
    const next = restartProgramRun(p, addDays(START, 5), 'weak');
    expect(next.method?.runFrom).toBe(addDays(START, 5));
    expect(next.method?.runs).toEqual([{ from: START, to: today, performed: 2, cause: 'relapse', reason: 'weak' }]);
    expect(programRunStatus(next, addDays(START, 5))?.relapse).toBeNull();
  });

  it('the method survives the device store and a merge with a copy from an older client', () => {
    const p = withDays(adopted(program()), UPDATE, ['held']);
    expect((parseStore(serializeStore(store([p]))).programs[0] as SinProgram).method).toEqual(p.method);
    const { method: _dropped, ...older } = p;
    expect(mergePrograms([older], [p])[0]?.method).toEqual(p.method);
    const restarted = restartProgramRun(p, '2026-12-05');
    expect(mergePrograms([p], [restarted])[0]?.method?.runFrom).toBe('2026-12-05');
  });

  it('a fourth program once all three reached the first milestone', () => {
    const today = addDays(START, 40);
    const three = ['a', 'b', 'c'].map((slug) => adopted(program(slug), START));
    expect(limits(store(three), today).program).toMatchObject({ count: 3, max: 3, full: true });
    expect(limitBlock(store(three), today, 'program')?.unlocksOn).toBe(addDays(today, 30));
    const kept = three.map((p) => withDays(p, START, Array<CheckInState>(30).fill('held')));
    expect(limits(store(kept), today).program).toMatchObject({ max: 4, full: false });
    expect(limits(store([kept[0] as SinProgram, kept[1] as SinProgram, three[2] as SinProgram]), today).program.max).toBe(3);
  });

  it('the garden draws a row per count, with a mark on each slip day', () => {
    let p = adopted(program(), START);
    p = withDays(p, START, ['held', 'fell_repented', 'fell_repented', 'fell_repented']);
    p = withDays(restartProgramRun(p, addDays(START, 4), 'busy'), addDays(START, 4), ['weak']);
    const beds = gardenBeds(store([p]), START, addDays(START, 6), addDays(START, 4));
    expect(beds).toEqual([
      expect.objectContaining({ kind: 'program', flowers: [START], slipDays: [addDays(START, 1), addDays(START, 2), addDays(START, 3)], run: expect.objectContaining({ archived: true, performed: 1 }) }),
      expect.objectContaining({ kind: 'program', flowers: [addDays(START, 4)], slipDays: [], run: expect.objectContaining({ archived: false, performed: 1 }) }),
    ]);
  });
});
