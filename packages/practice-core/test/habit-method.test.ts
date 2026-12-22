import { afterEach, describe, expect, it } from 'vitest';
import {
  adoptMethod,
  createPlan,
  DEFAULT_METHOD_CONFIG,
  emptyStore,
  gardenBeds,
  addDays,
  canIncrease,
  clearSlips,
  dayLogState,
  limitBlock,
  limits,
  logDone,
  startSeason,
  logSlips,
  mergeLogs,
  methodConfig,
  methodDay,
  milestoneNews,
  newMethod,
  parseMethodConfig,
  reductionChoices,
  relapseChoices,
  restartRun,
  runStatus,
  setDayState,
  setMethodConfig,
  validateMethodConfig,
  validatePlan,
  type Plan,
  type Store,
} from '../src/index.js';

const NOW = '2026-12-21T08:00:00.000Z';
const START = '2026-10-01';

function worship(id = 'w', createdOn = START, amount = 4, minimum = 2): Plan {
  return createPlan(
    { id, deedSlug: 'quran', title: id, unit: 'count', amount, minimum, activeDaysPerWeek: 7, slots: ['09:00'], createdOn, method: newMethod(createdOn, { current: 1 }) },
    NOW,
  );
}

function sin(id = 's', createdOn = START, target = 2, current = 6): Plan {
  return createPlan(
    { id, deedSlug: 'sidq', title: id, unit: 'slips', amount: 1, activeDaysPerWeek: 7, slots: ['21:00'], createdOn, method: newMethod(createdOn, { current, target }) },
    NOW,
  );
}

const store = (plans: Plan[]): Store => ({ ...emptyStore(), plans });

/** Logs `amount` on each of `n` days from `from`. */
function logDays(p: Plan, from: string, n: number, amount: number): Plan {
  let out = p;
  for (let i = 0; i < n; i++) out = logDone(out, addDays(from, i), amount);
  return out;
}

afterEach(() => {
  setMethodConfig(undefined);
});

describe('method config', () => {
  it('keeps the defaults for missing or broken fields and takes the valid ones', () => {
    const cfg = parseMethodConfig({ consecutiveSlips: 4, windowSlips: -1, milestones: [10, 5, 1], reduceMin: 0.6, reduceMax: 0.7 });
    expect(cfg.consecutiveSlips).toBe(4);
    expect(cfg.windowSlips).toBe(DEFAULT_METHOD_CONFIG.windowSlips);
    expect(cfg.milestones).toEqual([30, 70, 90]);
    expect([cfg.reduceMin, cfg.reduceMax]).toEqual([0.6, 0.7]);
    expect(validateMethodConfig({ ...DEFAULT_METHOD_CONFIG })).toBeNull();
    expect(validateMethodConfig({ ...DEFAULT_METHOD_CONFIG, worshipLimitRaised: 2 })).toMatch(/raised/);
  });

  it('the server’s numbers are in force once set', () => {
    setMethodConfig({ consecutiveSlips: 2 });
    expect(methodConfig().consecutiveSlips).toBe(2);
  });
});

describe('a day of an act of worship', () => {
  const today = '2026-10-20';
  it('is kept at the amount, minimum at «القدر الأدنى», a slip below it, open while it can be filled', () => {
    let p = worship();
    p = logDone(p, '2026-10-01', 4);
    p = logDone(p, '2026-10-02', 2);
    p = logDone(p, '2026-10-03', 1);
    const s = store([p]);
    expect(methodDay(s, p, '2026-10-01', today)).toBe('kept');
    expect(methodDay(s, p, '2026-10-02', today)).toBe('minimum');
    expect(methodDay(s, p, '2026-10-03', today)).toBe('slip');
    expect(methodDay(s, p, '2026-10-04', today)).toBe('slip');
    expect(methodDay(s, p, '2026-10-14', today)).toBe('open');
    expect(methodDay(s, p, today, today)).toBe('open');
  });

  it('an excused day is safe only for a member who did the habit before', () => {
    let s = store([worship()]);
    s = setDayState(s, '2026-10-01', 'shari', '2026-10-01', NOW);
    s = setDayState(s, '2026-10-05', 'travel', '2026-10-05', NOW);
    let p = logDone(s.plans[0] as Plan, '2026-10-03', 4);
    s = { ...s, plans: [p] };
    expect(methodDay(s, p, '2026-10-01', today)).toBe('slip');
    expect(methodDay(s, p, '2026-10-05', today)).toBe('excuse');
    // A sin has no excuse.
    p = sin();
    s = { ...s, plans: [p] };
    expect(methodDay(s, p, '2026-10-05', today)).toBe('slip');
  });
});

describe('relapse', () => {
  it('three slip days in a row once they are past the grace days', () => {
    let p = logDays(worship(), START, 5, 4);
    p = logDays(p, '2026-10-09', 3, 4);
    // 10-06, 10-07, 10-08 empty.
    expect(runStatus(store([p]), p, '2026-10-12')?.relapse).toBeNull();
    expect(runStatus(store([p]), p, '2026-10-16')?.relapse).toEqual({ on: '2026-10-08', cause: 'consecutive' });
  });

  it('more than 9 slip days in the first window, more than 7 in the next', () => {
    let p = worship();
    for (let i = 0; i < 30; i++) if (i % 3 !== 0) p = logDone(p, addDays(START, i), 4);
    // Every third day empty: 10 slips in days 1–30, never two in a row.
    const first = runStatus(store([p]), p, '2026-11-20');
    expect(first?.relapse?.cause).toBe('window');
    let q = worship();
    const empty = new Set([1, 5, 9, 13, 17, 21, 25, 31, 35, 39, 43, 47, 51, 55, 59]);
    for (let i = 0; i < 68; i++) if (!empty.has(i)) q = logDone(q, addDays(START, i), 4);
    // 7 slips in the first window (≤ 9), then the 8th of the second window (> 7) on day 60, once past its grace days.
    expect(runStatus(store([q]), q, '2026-12-06')?.relapse).toBeNull();
    expect(runStatus(store([q]), q, '2026-12-07')?.relapse).toEqual({ on: addDays(START, 59), cause: 'window' });
    expect(runStatus(store([q]), q, '2026-11-28')?.relapse).toBeNull();
  });

  it('no relapse back in time for a habit that takes the method on the update day', () => {
    let old = createPlan({ id: 'o', deedSlug: 'x', title: 'o', unit: 'times', amount: 1, activeDaysPerWeek: 7, slots: ['09:00'], createdOn: START }, NOW);
    old = logDays(old, START, 40, 1);
    const adopted = adoptMethod(old, '2026-12-01', undefined, NOW);
    expect(adopted.method).toEqual({ from: '2026-12-01', runFrom: START });
    expect(adopted.minimum).toBe(1);
    const status = runStatus(store([adopted]), adopted, '2026-12-03');
    expect(status?.relapse).toBeNull();
    expect(status?.performed).toBe(40);
    expect(status?.milestone.reached).toBe(30);
    // A weekly plan is not daily: no method.
    const weekly = createPlan({ ...old, id: 'k', rule: { kind: 'weekdays', days: [1] } }, NOW);
    expect(adoptMethod(weekly, '2026-12-01', undefined, NOW)).toBe(weekly);
  });
});

describe('milestones', () => {
  it('counts performed days, never breaks on a slip, and waits while a day is open', () => {
    let p = logDays(worship(), START, 18, 4);
    p = logDays(p, '2026-10-20', 11, 2);
    // 10-19 is a slip: no flower, no break.
    p = logDone(p, '2026-10-31', 4);
    const s = store([p]);
    const status = runStatus(s, p, '2026-10-31');
    expect(status?.performed).toBe(30);
    expect(status?.milestone).toMatchObject({ reached: 30, reachedOn: '2026-10-31', next: 70, held: false });
    expect(milestoneNews(status ?? null, '2026-10-31')).toBe(30);
    const early = runStatus(s, p, '2026-10-30');
    expect(early?.window).toMatchObject({ index: 0, minimumDays: 11, slips: 1, limit: 9 });
    expect(early?.manyMinimumDays).toBe(true);
    const p2 = logDone(logDays(worship(), START, 25, 4), '2026-10-28', 4);
    const held = runStatus(store([p2]), p2, '2026-10-29');
    expect(held?.milestone.held).toBe(true);
  });

  it('a sin steps only on days with no slip at all', () => {
    let p = sin();
    p = logSlips(p, START, 0, START, NOW);
    p = logSlips(p, '2026-10-02', 2, '2026-10-02', NOW);
    p = logSlips(p, '2026-10-03', 3, '2026-10-03', NOW);
    const s = store([p]);
    expect(p.log).toEqual({ [START]: 1, '2026-10-02': 1, '2026-10-03': 0 });
    expect(methodDay(s, p, '2026-10-02', '2026-10-03')).toBe('kept');
    expect(methodDay(s, p, '2026-10-03', '2026-10-03')).toBe('slip');
    expect(runStatus(s, p, '2026-10-03')?.performed).toBe(1);
    expect(validatePlan(p)).toBeNull();
  });

  it('a count taken back waits again like a day never entered, and is asked again', () => {
    let p = logSlips(sin(), '2026-10-02', 3, '2026-10-03', NOW);
    p = clearSlips(p, '2026-10-02', NOW);
    const s = store([p]);
    expect(p.slips).toBeUndefined();
    expect(methodDay(s, p, '2026-10-02', '2026-10-03')).toBe('open');
    expect(dayLogState(s, p, '2026-10-02', '2026-10-03')).toBe('ask');
    expect(validatePlan(p)).toBeNull();
  });

  it('a sin has no excuse day', () => {
    let p = logSlips(sin(), START, 0, START, NOW);
    const s = setDayState(store([p]), '2026-10-02', 'shari', '2026-10-02', NOW);
    p = s.plans[0] as Plan;
    expect(dayLogState(s, p, '2026-10-02', '2026-10-03')).toBe('ask');
    expect(methodDay(s, p, '2026-10-02', '2026-10-03')).toBe('open');
  });
});

describe('after a relapse', () => {
  it('offers a 50–80% cut, archives the run and starts a new one', () => {
    expect(reductionChoices(10, 1)).toEqual([5, 4, 3, 2]);
    expect(reductionChoices(1, 1)).toEqual([]);
    expect(reductionChoices(40, 1)).toEqual([20, 16, 12, 8]);
    let p = logDays(worship('w', START, 10, 2), START, 12, 10);
    const s = store([p]);
    p = restartRun(p, '2026-10-20', { cause: 'relapse', reason: 'busy', amount: 4 }, NOW);
    expect(p.amount).toBe(4);
    expect(p.method?.runFrom).toBe('2026-10-20');
    expect(p.method?.runs).toEqual([{ from: START, to: '2026-10-19', performed: 12, cause: 'relapse', reason: 'busy' }]);
    expect(validatePlan(p)).toBeNull();
    expect(runStatus(store([p]), p, '2026-10-20')?.performed).toBe(0);
  });

  it('a sin is offered a middle step above the present target', () => {
    expect(relapseChoices(sin('s', START, 1, 10))).toEqual([5, 4, 3, 2]);
    expect(relapseChoices(sin('s', START, 2, 4))).toEqual([3]);
    expect(relapseChoices(sin('s', START, 5, 10))).toEqual([9, 8, 7, 6]);
    expect(relapseChoices(sin('s', START, 3, 4))).toEqual([]);
  });
});

describe('step up', () => {
  it('opens after the first milestone at this amount, by one step, and keeps the count', () => {
    const p = logDays(worship('w', START, 4, 2), START, 29, 4);
    expect(canIncrease(p, '2026-10-30')).toBe(false);
    expect(canIncrease(logDone(p, '2026-10-30', 4), '2026-10-31')).toBe(true);
  });
});

describe('limits', () => {
  it('a fourth act of worship once one of the three reaches 30; a fourth sin once all three do', () => {
    const t = '2026-10-31';
    const w = [worship('a'), worship('b'), worship('c')];
    expect(limits(store(w), t).sapling).toMatchObject({ count: 3, max: 3, full: true });
    expect(limitBlock(store(w), t, 'sapling')?.unlocksOn).toBe(addDays(t, 30));
    const ready = [logDays(w[0] as Plan, START, 30, 4), w[1] as Plan, w[2] as Plan];
    expect(limits(store(ready), t).sapling).toMatchObject({ max: 4, full: false });
    const sins = [sin('x'), sin('y'), sin('z')];
    expect(limits(store(sins), t).sin).toMatchObject({ count: 3, max: 3, full: true });
    const clean = (p: Plan) => {
      let out = p;
      for (let i = 0; i < 30; i++) out = logSlips(out, addDays(START, i), 0, t, NOW);
      return out;
    };
    expect(limits(store([clean(sins[0] as Plan), clean(sins[1] as Plan), sins[2] as Plan]), t).sin.max).toBe(3);
    expect(limits(store(sins.map(clean)), t).sin.max).toBe(4);
    // Sins and acts of worship hold separate places.
    expect(limits(store([...w, ...sins]), t).sapling.count).toBe(3);
  });
});

describe('garden', () => {
  it('draws one flower for a day, whether it did the amount or a season\'s extra («أدومها وإن قلّ»)', () => {
    const p = startSeason(logDays(worship(), START, 1, 4), 20, '2026-10-30', NOW);
    const beds = gardenBeds(store([logDone(p, '2026-10-02', 20)]), START, '2026-10-02', '2026-10-02');
    expect(beds).toHaveLength(1);
    expect(beds[0]?.flowers).toEqual([START, '2026-10-02']);
    expect(Object.keys(beds[0] ?? {}).sort()).toEqual(['flowers', 'kind', 'planId', 'run', 'slipDays']);
  });

  it('marks slip days, flowers an excused day, and starts a new row after a relapse', () => {
    let s = store([logDays(worship(), START, 3, 4)]);
    s = setDayState(s, '2026-10-04', 'sick', '2026-10-04', NOW);
    let p = s.plans[0] as Plan;
    const beds = gardenBeds({ ...s, plans: [p] }, START, '2026-10-16', '2026-10-16');
    expect(beds).toHaveLength(1);
    expect(beds[0]).toMatchObject({ flowers: [START, '2026-10-02', '2026-10-03', '2026-10-04'], slipDays: ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08'] });
    p = restartRun(p, '2026-10-16', { cause: 'relapse', reason: 'forgot' }, NOW);
    const after = gardenBeds({ ...s, plans: [p] }, START, '2026-10-16', '2026-10-16');
    expect(after.map((b) => (b.kind === 'habit' ? b.run : null))).toEqual([
      { from: START, to: '2026-10-15', performed: 3, archived: true },
      { from: '2026-10-16', to: null, performed: 0, archived: false },
    ]);
  });
});

describe('sync of slips', () => {
  it('the later entry wins and its slips travel with it', () => {
    const a = { log: { '2026-10-01': 1 }, logCorrectedAt: { '2026-10-01': '2026-10-01T20:00:00.000Z' }, slips: { '2026-10-01': 1 } };
    const b = { log: { '2026-10-01': 0 }, logCorrectedAt: { '2026-10-01': '2026-10-01T21:00:00.000Z' }, slips: { '2026-10-01': 4 } };
    expect(mergeLogs(a, b)).toEqual(b);
    expect(mergeLogs(b, a)).toEqual(b);
  });
});
