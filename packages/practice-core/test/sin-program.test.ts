import { describe, expect, it } from 'vitest';
import {
  addDays,
  afterFall,
  checkIn,
  checkInState,
  CHECK_IN_STATES,
  validateCheckIn,
  activePrograms,
  cleanOwnSinName,
  focusProgram,
  isHelpOnlySin,
  momentProgram,
  runningPrograms,
  isOwnSin,
  programSins,
  openPrograms,
  OWN_SIN_NAME_MAX,
  ownSinName,
  ownSinSlug,
  parsePrograms,
  randomBytes,
  sealPrograms,
  currentStage,
  endProgram,
  mergePrograms,
  pathFor,
  stagesFor,
  startProgram,
  summary,
  validateProgram,
  type SinProgram,
} from '../src/index.js';

const START = '2026-11-01';

function withCheckIns(p: SinProgram, from: string, days: number[]): SinProgram {
  let out = p;
  for (const d of days) out = checkIn(out, addDays(from, d), 'held');
  return out;
}

describe('paths (owner decision 2026-10-28)', () => {
  it('allows gradual only for haqq_allah when leaving at once is very hard', () => {
    expect(pathFor('haqq_allah', true)).toBe('gradual');
    expect(pathFor('haqq_allah', false)).toBe('cut');
    expect(pathFor('haqq_ibad', false)).toBe('cut');
  });

  it('haqq_ibad cannot be gradual, even when the user says it is hard', () => {
    const p = startProgram({ sinSlug: 'ghiba', category: 'haqq_ibad', hardToLeaveAtOnce: true, startedOn: START });
    expect(p.path).toBe('cut');
    expect(validateProgram({ ...p, path: 'gradual' })).toMatch(/cannot be gradual/);
  });

  it('walks the same stages for both categories, with no restore-rights stage (round 8)', () => {
    expect(stagesFor('haqq_allah')).toEqual(['harms', 'alternatives', 'environment', 'limits', 'leave']);
    expect(stagesFor('haqq_ibad')).toEqual(stagesFor('haqq_allah'));
  });

  it('rejects bad input', () => {
    expect(() => startProgram({ sinSlug: '', category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: START })).toThrow();
    expect(() => startProgram({ sinSlug: 'x', category: 'other' as never, hardToLeaveAtOnce: false, startedOn: START })).toThrow();
    expect(() => startProgram({ sinSlug: 'x', category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: 'now' })).toThrow();
  });
});

describe('checkIn', () => {
  const p = startProgram({ sinSlug: 'reels', category: 'haqq_allah', hardToLeaveAtOnce: true, startedOn: START });

  it('keeps one entry per date, sorted, notes local', () => {
    let q = checkIn(p, '2026-11-03', 'held', 'بعد الفجر كان أسهل');
    q = checkIn(q, '2026-11-02', 'weak');
    q = checkIn(q, '2026-11-03', 'fell_repented');
    expect(q.checkIns.map(({ updatedAt: _, ...c }) => c)).toEqual([
      { date: '2026-11-02', value: 'weak' },
      { date: '2026-11-03', value: 'fell_repented', note: 'بعد الفجر كان أسهل' },
    ]);
    expect(q.checkIns.every((c) => typeof c.updatedAt === 'string')).toBe(true);
    expect(checkIn(q, '2026-11-03', 'held', 'جديد').checkIns[1]?.note).toBe('جديد');
    expect(p.checkIns).toEqual([]);
  });

  it('rejects invalid values', () => {
    expect(() => checkIn(p, '2026-11-02', 'failed' as never)).toThrow(RangeError);
    expect(() => checkIn(p, '2026-11-31', 'held')).toThrow(RangeError);
  });
});

describe('currentStage', () => {
  const p = startProgram({ sinSlug: 'reels', category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: START });

  it('stays in the first stage for at least 7 days', () => {
    const q = withCheckIns(p, START, [0, 1, 2, 3, 4, 5]);
    expect(currentStage(q, START)).toEqual({ stage: 'harms', index: 0, since: START });
    expect(currentStage(q, addDays(START, 6)).stage).toBe('harms');
    expect(currentStage(q, addDays(START, 7))).toEqual({ stage: 'alternatives', index: 1, since: addDays(START, 7) });
  });

  it('stays without ≥ 4 check-ins in the last 7 days, and advances once they come', () => {
    const q = withCheckIns(p, START, [0, 1, 2]);
    expect(currentStage(q, addDays(START, 20)).stage).toBe('harms');
    const r = withCheckIns(q, START, [20]);
    // No 7-day window ever holds 4 check-ins: still the first stage, with no penalty.
    expect(currentStage(r, addDays(START, 21)).stage).toBe('harms');
    const s = withCheckIns(p, START, [10, 11, 12, 13]);
    expect(currentStage(s, addDays(START, 13)).stage).toBe('harms');
    expect(currentStage(s, addDays(START, 14))).toEqual({ stage: 'alternatives', index: 1, since: addDays(START, 14) });
  });

  it('counts any check-in value (showing up is what matters)', () => {
    let q = p;
    for (const [d, v] of [[0, 'held'], [1, 'weak'], [2, 'fell_repented'], [3, 'weak']] as const) q = checkIn(q, addDays(START, d), v);
    expect(currentStage(q, addDays(START, 7)).stage).toBe('alternatives');
  });

  it('walks through every stage and stays on leave', () => {
    const daily = withCheckIns(p, START, Array.from({ length: 60 }, (_, i) => i));
    expect(currentStage(daily, addDays(START, 14)).stage).toBe('environment');
    expect(currentStage(daily, addDays(START, 21)).stage).toBe('limits');
    expect(currentStage(daily, addDays(START, 28))).toEqual({ stage: 'leave', index: 4, since: addDays(START, 28) });
    expect(currentStage(daily, addDays(START, 59)).stage).toBe('leave');
  });

  it('haqq_ibad reaches leave after limits', () => {
    const ibad = startProgram({ sinSlug: 'ghiba', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: START });
    const daily = withCheckIns(ibad, START, Array.from({ length: 60 }, (_, i) => i));
    expect(currentStage(daily, addDays(START, 28)).stage).toBe('leave');
  });
});

describe('the five day states (round 8)', () => {
  const base = () => startProgram({ sinSlug: 'ghiba', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: START });

  it('lists the states in the owner order', () => {
    expect(CHECK_IN_STATES).toEqual(['held', 'weak', 'caught', 'fell_repented', 'fell_unrepented']);
  });

  it('stores the two new states as the nearest old value plus a detail', () => {
    const caught = checkIn(base(), START, 'caught').checkIns[0]!;
    expect(caught).toMatchObject({ value: 'weak', detail: 'caught' });
    expect(checkInState(caught)).toBe('caught');
    const open = checkIn(base(), START, 'fell_unrepented').checkIns[0]!;
    expect(open).toMatchObject({ value: 'fell_repented', detail: 'unrepented' });
    expect(checkInState(open)).toBe('fell_unrepented');
  });

  it('drops the detail when the day changes to an old state', () => {
    const p = checkIn(checkIn(base(), START, 'fell_unrepented'), START, 'fell_repented');
    expect(p.checkIns[0]).not.toHaveProperty('detail');
    expect(checkInState(p.checkIns[0]!)).toBe('fell_repented');
  });

  it('counts «caught» with the weak days and «not repented yet» with the falls', () => {
    let p = base();
    p = checkIn(p, START, 'caught');
    p = checkIn(p, addDays(START, 1), 'fell_unrepented');
    p = checkIn(p, addDays(START, 2), 'held');
    expect(summary(p, START, addDays(START, 2))).toMatchObject({ held: 1, weak: 1, fell_repented: 1, daysCheckedIn: 3 });
  });

  it('rejects a detail on the wrong value, and a reader drops it but keeps the day', () => {
    expect(validateCheckIn({ date: START, value: 'held', detail: 'caught' })).toMatch(/detail/);
    const [kept] = parsePrograms([{ ...base(), checkIns: [{ date: START, value: 'held', detail: 'unrepented' }] }]);
    expect(kept!.checkIns).toEqual([{ date: START, value: 'held' }]);
  });

  it('keeps the detail through a save and a read', () => {
    const p = checkIn(base(), START, 'caught');
    const [read] = parsePrograms(JSON.parse(JSON.stringify([p])));
    expect(checkInState(read!.checkIns[0]!)).toBe('caught');
  });
});

describe('summary and afterFall', () => {
  it('counts values in range with no streaks', () => {
    let p = startProgram({ sinSlug: 'reels', category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: START });
    p = checkIn(p, '2026-11-01', 'held');
    p = checkIn(p, '2026-11-02', 'weak');
    p = checkIn(p, '2026-11-03', 'fell_repented');
    p = checkIn(p, '2026-11-04', 'held');
    p = checkIn(p, '2026-11-20', 'held');
    const s = summary(p, '2026-11-01', '2026-11-07');
    expect(s).toEqual({ held: 2, weak: 1, fell_repented: 1, daysCheckedIn: 4, days: 7 });
    expect(Object.keys(s).some((k) => /streak|fail/i.test(k))).toBe(false);
  });

  it('afterFall points to the «خربانة؟ صلّحها» content', () => {
    const p = startProgram({ sinSlug: 'reels', category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: START });
    expect(afterFall(checkIn(p, START, 'fell_repented'))).toBe('fixit');
  });
});

describe('endProgram / mergePrograms', () => {
  const T = (h: number) => `2026-11-0${h}T10:00:00.000Z`;
  const base = (at: string) => startProgram({ sinSlug: 'ghiba', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: '2026-11-01' }, at);

  it('ending drops check-ins and notes and keeps only a marker; an ended program takes no check-in', () => {
    const p = checkIn(base(T(1)), '2026-11-02', 'held', 'سرّ', T(2));
    const ended = endProgram(p, T(3));
    expect(ended).toEqual({ sinSlug: 'ghiba', category: 'haqq_ibad', path: 'cut', startedOn: '2026-11-01', checkIns: [], updatedAt: T(3), endedAt: T(3) });
    expect(JSON.stringify(ended)).not.toContain('سرّ');
    expect(activePrograms([ended, base(T(1))])).toHaveLength(1);
    expect(() => checkIn(ended, '2026-11-04', 'held')).toThrow(RangeError);
    expect(validateProgram(ended)).toBeNull();
  });

  it('an end beats an older copy (it does not come back), and a later restart beats the end, in either order', () => {
    const old = checkIn(base(T(1)), '2026-11-02', 'held', undefined, T(4));
    const ended = endProgram(base(T(1)), T(5));
    expect(mergePrograms([old], [ended])).toEqual([ended]);
    expect(mergePrograms([ended], [old])).toEqual([ended]);
    const again = base(T(6));
    expect(mergePrograms([ended], [again])).toEqual([again]);
    expect(mergePrograms([again], [ended])).toEqual([again]);
  });

  it('on the same date the later check-in wins with its note, whichever device has more check-ins', () => {
    let many = base(T(1));
    for (const d of ['2026-11-01', '2026-11-02', '2026-11-03']) many = checkIn(many, d, 'held', 'قديم', T(2));
    const edited = checkIn(base(T(1)), '2026-11-03', 'weak', 'تعديل اليوم', T(3));
    for (const merged of [mergePrograms([many], [edited]), mergePrograms([edited], [many])]) {
      expect(merged[0]?.checkIns).toHaveLength(3);
      expect(merged[0]?.checkIns[2]).toMatchObject({ date: '2026-11-03', value: 'weak', note: 'تعديل اليوم' });
    }
  });
});

describe('«ذنب غير موجود في القائمة»: a sin the member names (owner, 2026-12-11)', () => {
  const T = '2026-12-11T10:00:00.000Z';
  const SLUG = 'own:3f2b8c1e-0d4a-4c55-9a77-2b1c0e9f6a10';
  const own = (name = 'السهر على الهاتف', now = T) =>
    startProgram({ sinSlug: SLUG, ownName: name, category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: START }, now);

  it('tells an own sin from a catalog slug', () => {
    expect(isOwnSin(SLUG)).toBe(true);
    expect(isOwnSin('ghibah')).toBe(false);
    expect(isOwnSin('own:')).toBe(false);
    expect(isOwnSin('own:a b')).toBe(false);
    expect(isOwnSin(`own:${'x'.repeat(65)}`)).toBe(false);
  });

  it('builds the slug from a client id and refuses a bad one', () => {
    expect(ownSinSlug('abc_1-2')).toBe('own:abc_1-2');
    expect(() => ownSinSlug('')).toThrow(RangeError);
    expect(() => ownSinSlug('a/b')).toThrow(RangeError);
  });

  it('cleans the name: one line, no hidden characters, at most 40 characters', () => {
    const rlo = String.fromCharCode(0x202e);
    expect(cleanOwnSinName('  السهر\n على   الهاتف  ')).toBe('السهر على الهاتف');
    expect(cleanOwnSinName(`a${rlo}b${String.fromCharCode(0)}c`)).toBe('abc');
    expect(cleanOwnSinName('ب'.repeat(OWN_SIN_NAME_MAX + 5))).toBe('ب'.repeat(OWN_SIN_NAME_MAX));
    // Characters, not UTF-16 units: a pair is never cut in half.
    expect(Array.from(cleanOwnSinName('😀'.repeat(50)) ?? '')).toHaveLength(OWN_SIN_NAME_MAX);
    expect(cleanOwnSinName('   ')).toBeNull();
    expect(cleanOwnSinName(42)).toBeNull();
  });

  it('starts an own program with its cleaned name, the cut path, and refuses a missing or misplaced name', () => {
    const p = own('  سرّي  ');
    expect(p).toMatchObject({ sinSlug: SLUG, ownName: 'سرّي', path: 'cut', checkIns: [] });
    expect(validateProgram(p)).toBeNull();
    expect(() => startProgram({ sinSlug: SLUG, category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: START })).toThrow(RangeError);
    expect(() =>
      startProgram({ sinSlug: 'ghibah', ownName: 'x', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: START }),
    ).toThrow(RangeError);
    // A catalog program is unchanged: no name field at all.
    expect('ownName' in startProgram({ sinSlug: 'ghibah', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: START })).toBe(false);
  });

  it('validates the name only where it belongs', () => {
    expect(validateProgram({ ...own(), ownName: undefined })).toBeNull();
    expect(validateProgram({ ...own(), ownName: 'x'.repeat(OWN_SIN_NAME_MAX + 1) })).toMatch(/ownName/);
    expect(validateProgram({ ...own(), ownName: ' padded ' })).toMatch(/ownName/);
    expect(validateProgram({ ...own(), ownName: 7 })).toMatch(/ownName/);
    expect(validateProgram({ ...own(), sinSlug: 'ghibah' })).toMatch(/own sin only/);
    expect(validateProgram({ ...own(), endedAt: T })).toMatch(/ended/);
  });

  it('names a running own program only', () => {
    const p = own();
    expect(ownSinName([p], SLUG)).toBe('السهر على الهاتف');
    expect(ownSinName([endProgram(p, T)], SLUG)).toBeNull();
    expect(ownSinName([p], 'ghibah')).toBeNull();
    expect(ownSinName([], SLUG)).toBeNull();
  });

  it('ending it drops the name with the notes', () => {
    const ended = endProgram(checkIn(own(), START, 'held', 'ملاحظة'), T);
    expect(ended.ownName).toBeUndefined();
    expect(validateProgram(ended)).toBeNull();
  });

  it('keeps the name through storage, cleaning it, and drops a misplaced one without losing the program', () => {
    const p = checkIn(own(), START, 'weak');
    expect(parsePrograms([p])).toEqual([p]);
    const long = parsePrograms([{ ...p, ownName: `  ${'ب'.repeat(60)}\n` }]);
    expect(long[0]?.ownName).toBe('ب'.repeat(OWN_SIN_NAME_MAX));
    const blank = parsePrograms([{ ...p, ownName: '   ' }]);
    expect(blank).toHaveLength(1);
    expect(blank[0]?.ownName).toBeUndefined();
    const catalog = startProgram({ sinSlug: 'ghibah', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: START });
    const misplaced = parsePrograms([{ ...catalog, ownName: 'x' }]);
    expect(misplaced).toHaveLength(1);
    expect(misplaced[0]).toEqual(catalog);
    const marker = parsePrograms([{ ...endProgram(p, T), ownName: 'x' }]);
    expect(marker[0]?.endedAt).toBe(T);
    expect(marker[0]?.ownName).toBeUndefined();
  });

  it('keeps the name when the other copy lost it (an older client) and lets an end win as before', () => {
    const mine = own();
    const stripped: SinProgram = { ...checkIn(mine, START, 'held', undefined, T) };
    delete stripped.ownName;
    const [merged] = mergePrograms([stripped], [mine]);
    expect(merged?.ownName).toBe('السهر على الهاتف');
    expect(merged?.checkIns).toHaveLength(1);
    const [ended] = mergePrograms([mine], [endProgram(mine, '2026-12-12T10:00:00.000Z')]);
    expect(ended?.endedAt).toBeDefined();
    expect(ended?.ownName).toBeUndefined();
  });

  it('travels inside the sealed vault with its name', () => {
    const key = randomBytes(32);
    const p = checkIn(own(), START, 'held', 'سرّ');
    expect(openPrograms(sealPrograms([p], key), key)).toEqual([p]);
  });
});

describe('help-only sins (owner, 2026-12-22)', () => {
  const list = [{ slug: 'qatl' }, { slug: 'intihar' }, { slug: 'ghiba' }];

  it('never offers «قتل الإنسان نفسه» as a «تخفَّف» program, and keeps «قتل النفس»', () => {
    expect(isHelpOnlySin('intihar')).toBe(true);
    expect(isHelpOnlySin('qatl')).toBe(false);
    expect(programSins(list).map((s) => s.slug)).toEqual(['qatl', 'ghiba']);
  });

  it('keeps a program started before on the device, untouched', () => {
    const before = startProgram({ sinSlug: 'intihar', category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: START });
    expect(activePrograms([before])).toEqual([before]);
  });

  it('leaves such a program out of the day: no check-in, no reminder, no «لحظة مجاهدة»', () => {
    const before = startProgram({ sinSlug: 'intihar', category: 'haqq_allah', hardToLeaveAtOnce: false, startedOn: START });
    const other = startProgram({ sinSlug: 'ghiba', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: START });
    expect(runningPrograms([before, other])).toEqual([other]);
    expect(focusProgram([before], START)).toBeNull();
    expect(momentProgram([before], 'intihar', START)).toBeNull();
  });
});
