import { describe, expect, it } from 'vitest';
import {
  checkIn,
  createPlan,
  emptyStore,
  endProgram,
  flowerCount,
  gardenBeds,
  logDone,
  pausePlan,
  startProgram,
  type Plan,
  type SinProgram,
  type Store,
} from '../src/index.js';

const NOW = '2026-12-19T08:00:00.000Z';
const TODAY = '2026-12-19';

function plan(id: string, createdOn = '2026-12-01', amount = 2): Plan {
  return createPlan({ id, deedSlug: 'x', title: id, unit: 'count', amount, activeDaysPerWeek: 7, slots: ['09:00'], createdOn }, NOW);
}

function program(startedOn = '2026-12-10'): SinProgram {
  return startProgram({ sinSlug: 'ghiba', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn }, NOW);
}

function store(plans: Plan[], programs: SinProgram[] = []): Store {
  return { ...emptyStore(), plans, programs };
}

describe('garden log («سجلّي» as a garden)', () => {
  it('a habit flowers on every day logged with any amount, never on a day without a log', () => {
    let p = plan('a');
    p = logDone(p, '2026-12-14', 2);
    p = logDone(p, '2026-12-15', 1);
    const [bed] = gardenBeds(store([p]), '2026-12-13', '2026-12-19', TODAY);
    expect(bed).toEqual({ kind: 'habit', planId: 'a', flowers: ['2026-12-14', '2026-12-15'] });
  });

  it('a held day and a weak day of «تخفَّف» are flowers; a fall and an empty day add nothing', () => {
    let pr = program();
    pr = checkIn(pr, '2026-12-14', 'held', undefined, NOW);
    pr = checkIn(pr, '2026-12-15', 'weak', undefined, NOW);
    pr = checkIn(pr, '2026-12-16', 'fell_repented', undefined, NOW);
    const beds = gardenBeds(store([], [pr]), '2026-12-13', '2026-12-19', TODAY);
    expect(beds).toEqual([{ kind: 'program', index: 0, sinSlug: 'ghiba', flowers: ['2026-12-14', '2026-12-15'] }]);
  });

  it('keeps out periodic acts, plans made after the range, ended programs and days after today', () => {
    const periodic = plan('p');
    const later = plan('later', '2026-12-25');
    let kept = plan('k');
    kept = logDone(kept, '2026-12-19', 2);
    const ended = endProgram(checkIn(program(), '2026-12-14', 'held', undefined, NOW), NOW);
    const beds = gardenBeds(store([periodic, later, kept], [ended]), '2026-12-13', '2026-12-31', TODAY, {
      isPeriodicAct: (x) => x.id === 'p',
    });
    expect(beds.map((b) => (b.kind === 'habit' ? b.planId : b.kind))).toEqual(['k']);
    expect(beds[0]?.flowers).toEqual(['2026-12-19']);
  });

  it('a habit archived for the whole range has no bed; one archived inside it keeps its flowers before', () => {
    let whole = logDone(plan('w', '2026-11-01'), '2026-11-05', 2);
    whole = pausePlan(whole, '2026-11-10', NOW);
    let part = logDone(plan('p2', '2026-12-01'), '2026-12-14', 2);
    part = pausePlan(part, '2026-12-16', NOW);
    const beds = gardenBeds(store([whole, part]), '2026-12-13', '2026-12-19', TODAY);
    expect(beds).toEqual([{ kind: 'habit', planId: 'p2', flowers: ['2026-12-14'] }]);
  });

  it('a program started inside the range counts only from its start, and the flowers are counted together', () => {
    let pr = program('2026-12-15');
    pr = { ...pr, checkIns: [{ date: '2026-12-14', value: 'held' }, { date: '2026-12-15', value: 'held' }] };
    let p = plan('a');
    p = logDone(p, '2026-12-15', 2);
    const beds = gardenBeds(store([p], [pr]), '2026-12-13', '2026-12-19', TODAY);
    expect(beds[1]?.flowers).toEqual(['2026-12-15']);
    expect(flowerCount(beds)).toBe(2);
  });

  it('a month with 12 habits and 3 programs stays one pass (370+ flowers)', () => {
    const plans = Array.from({ length: 12 }, (_, i) => {
      let p = plan(`h${i}`, '2026-11-01');
      for (let d = 1; d <= 19; d++) p = logDone(p, `2026-12-${String(d).padStart(2, '0')}`, 2);
      return p;
    });
    const programs = Array.from({ length: 3 }, () => {
      let pr = program('2026-11-01');
      for (let d = 1; d <= 19; d++) pr = checkIn(pr, `2026-12-${String(d).padStart(2, '0')}`, 'held', undefined, NOW);
      return pr;
    });
    const beds = gardenBeds(store(plans, programs), '2026-12-01', '2026-12-31', TODAY);
    expect(beds).toHaveLength(15);
    expect(flowerCount(beds)).toBe(15 * 19);
    expect(beds.filter((b) => b.kind === 'program').map((b) => (b.kind === 'program' ? b.index : -1))).toEqual([0, 1, 2]);
  });
});
