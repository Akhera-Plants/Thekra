/**
 * Account sync body (practice-core `buildSyncRequest`, contract §3) and the one-time migration of data written
 * by the first app version. The sin program (slug, check-ins, notes) must never be in a sync body.
 */

import {
  annotateCheckIn,
  applyServerChanges,
  buildSyncRequest,
  checkIn,
  createPlan,
  createRelative,
  deletePlan,
  emptyStore,
  localChanges,
  logDone,
  parseStore,
  setDayState,
  startProgram,
  updatePlan,
  updateSettings,
  upsertPlan,
  upsertRelative,
  type Store,
} from '@thekra/practice-core';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

jest.mock('expo-secure-store', () => ({ WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x', getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('../lib/api/practice', () => ({ getPracticeChanges: jest.fn(), postPracticeSync: jest.fn() }));

import { migrateLegacy } from '../lib/practice/practice-store';
import { assertNoPrograms, refusalAfter, REFUSED_RUNS_BEFORE_NOTICE, syncPractice, useSyncStatus } from '../lib/practice/sync-runner';
import { parsePrefs } from '../lib/practice/prefs';

const NOW = '2026-10-28T10:00:00.000Z';
const PLAN_ID = '7b0c1d9e-3f43-4a7e-9c55-0d6f1b2a3c4d';
const REL_ID = '0f6e8c1a-2b3d-4e5f-8a9b-1c2d3e4f5a6b';

function store(): Store {
  let s = emptyStore();
  s = upsertPlan(
    s,
    createPlan(
      {
        id: PLAN_ID,
        habitKey: 'quran-wird',
        deedSlug: 'quran',
        title: 'ورد القرآن',
        unit: 'minutes',
        amount: 5,
        activeDaysPerWeek: 3,
        slots: ['06:00', '21:00'],
        createdOn: '2026-10-01',
      },
      NOW,
    ),
    NOW,
  );
  s = updatePlan(s, PLAN_ID, (p) => logDone(p, '2026-10-27', 5), NOW);
  s = upsertRelative(s, createRelative({ id: REL_ID, name: 'خالتي', relation: 'خالة', rule: { kind: 'everyNDays', n: 7, anchor: '2026-10-01' } }, NOW), NOW);
  s = updateSettings(s, { hijriOffset: 1, freeMinutesPerDay: 120 }, NOW);
  let program = startProgram({ sinSlug: 'ghibah', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: '2026-10-20' });
  program = checkIn(program, '2026-10-27', 'fell_repented', 'سرّ لا يعرفه أحد');
  return { ...s, programs: [program] };
}

function expectNoSinData(body: unknown) {
  const json = JSON.stringify(body);
  expect(json).not.toContain('programs');
  expect(json).not.toContain('ghibah');
  expect(json).not.toContain('سرّ');
  expect(json).not.toContain('fell_repented');
  expect(json).not.toContain('checkIns');
  expect(() => assertNoPrograms(body)).not.toThrow();
}

describe('sync body', () => {
  it('carries plans, logs, relatives and settings, and nothing from the sin program', () => {
    const body = buildSyncRequest(store());
    expect(body.since).toBeNull();
    expect(body.changes.plans).toHaveLength(1);
    expect(body.changes.plans[0]).toMatchObject({ id: PLAN_ID, habitKey: 'quran-wird', amount: 5, deletedAt: null });
    expect(body.changes.logs).toEqual([{ planId: PLAN_ID, date: '2026-10-27', amount: 5 }]);
    expect(body.changes.relatives[0]).toMatchObject({ id: REL_ID, name: 'خالتي' });
    expect(body.changes.settings).toMatchObject({ hijriOffset: 1, freeMinutesPerDay: 120 });
    expectNoSinData(body);
  });

  it('a deleted plan goes out as { id, clientUpdatedAt, deletedAt } only', () => {
    const body = buildSyncRequest(deletePlan(store(), PLAN_ID, '2026-10-28T11:00:00.000Z'));
    expect(body.changes.plans).toEqual([
      { id: PLAN_ID, clientUpdatedAt: '2026-10-28T11:00:00.000Z', deletedAt: '2026-10-28T11:00:00.000Z' },
    ]);
    expectNoSinData(body);
  });

  it.each(['sick', 'travel'] as const)('the reason of an excused day (%s) stays on the device', (state) => {
    const json = JSON.stringify(buildSyncRequest(setDayState(store(), '2026-10-27', state, '2026-10-28', NOW)));
    expect(json).toContain('2026-10-27');
    expect(json).not.toContain(state);
  });

  it('the reason of a legal bar and a return after a sin stay on the device', () => {
    let s = setDayState(updateSettings(store(), { gender: 'female' }, NOW), '2026-10-27', 'shari', '2026-10-28', NOW);
    s = { ...s, programs: s.programs.map((p) => annotateCheckIn(p, '2026-10-27', { returned: { on: '2026-10-28', by: 'sadaqah-weekly' } })) };
    const body = buildSyncRequest(s);
    const json = JSON.stringify(body);
    expect(json).toContain('2026-10-27');
    for (const word of ['shari', 'returned', 'sadaqah-weekly']) expect(json).not.toContain(word);
    expectNoSinData(body);
  });

  it('nothing pending after the server acknowledges, programs untouched', () => {
    const s = store();
    const body = buildSyncRequest(s);
    const response = {
      serverTime: '2026-10-28T12:00:00.000Z',
      settings: { ...body.changes.settings! },
      plans: body.changes.plans,
      logs: body.changes.logs,
      relatives: body.changes.relatives,
      contacts: body.changes.contacts,
    };
    const after = applyServerChanges(s, response);
    expect(after.sync.lastSyncedAt).toBe('2026-10-28T12:00:00.000Z');
    expect(after.programs).toEqual(s.programs);
    const next = buildSyncRequest(after);
    expect(next.since).toBe('2026-10-28T12:00:00.000Z');
    expect(next.changes).toEqual({ plans: [], logs: [], relatives: [], contacts: [] });
  });

  it('assertNoPrograms stops a body with a programs key anywhere', () => {
    expect(() => assertNoPrograms({ changes: { plans: [], extra: { programs: [] } } })).toThrow();
  });
});

describe('migration of the first app version', () => {
  it('upgrades a { v: 1 } store, gives plans/relatives UUID ids, moves rule and free minutes into the store', () => {
    const v1 = {
      v: 1,
      plans: [
        {
          id: 'duha',
          deedSlug: 'nawafil',
          title: 'صلاة الضحى',
          unit: 'times',
          amount: 1,
          activeDaysPerWeek: 3,
          slots: ['09:30'],
          createdOn: '2026-10-01',
          amountChangedOn: '2026-10-01',
          log: { '2026-10-27': 1 },
        },
      ],
      relatives: [{ id: 'rel-abc-123', name: 'خالتي', relation: '', rule: { kind: 'everyNDays', n: 7, anchor: '2026-10-01' }, history: [] }],
      programs: [],
      settings: { hijriOffset: 0 },
    };
    const prefs = JSON.stringify({ v: 1, planRules: { duha: { kind: 'weekdays', days: [5] } }, freeMinutesPerDay: 90 });
    let n = 0;
    const ids = [PLAN_ID, REL_ID];
    const { store: s, changed } = migrateLegacy(parseStore(v1, NOW), prefs, () => ids[n++] as string);
    expect(changed).toBe(true);
    expect(s.v).toBe(2);
    expect(s.plans[0]).toMatchObject({ id: PLAN_ID, habitKey: 'duha', rule: { kind: 'weekdays', days: [5] }, log: { '2026-10-27': 1 } });
    expect(s.relatives[0]?.id).toBe(REL_ID);
    expect(s.settings.freeMinutesPerDay).toBe(90);
    expect(s.tombstones).toEqual([]); // the old ids were never synced: no tombstone for them
    const body = buildSyncRequest(s);
    expect(body.changes.plans.map((p) => p.id)).toEqual([PLAN_ID]); // the habit key is never sent as an id
    expect(JSON.stringify(body)).not.toContain('rel-abc-123');
  });
});

describe('fasting qada kept on this device by an older version (owner round 8, R7)', () => {
  const record = { owed: 6, done: 2, startedOn: '2026-12-11' };

  it('is never uploaded by itself: it waits in the prefs for the member choice', () => {
    const { store, changed } = migrateLegacy(emptyStore(), JSON.stringify({ v: 1, fastingQada: record }), () => 'x');
    expect(changed).toBe(false);
    expect(store.settings.fastingQada).toBeUndefined();
    expect(localChanges(store).settings).toBeUndefined();
    expect(parsePrefs({ v: 1, fastingQada: record }).deviceFastingQada).toEqual(record);
  });

  it('keeps its place once the prefs are rewritten, and an unreadable one is dropped', () => {
    const rewritten = JSON.parse(JSON.stringify(parsePrefs({ v: 1, fastingQada: record })));
    expect(parsePrefs(rewritten).deviceFastingQada).toEqual(record);
    expect(parsePrefs({ v: 1, fastingQada: { owed: 'ten' } }).deviceFastingQada).toBeNull();
    expect(parsePrefs({ ...rewritten, deviceFastingQada: null }).deviceFastingQada).toBeNull();
  });
});

describe('a body the server keeps refusing (round 9 ش-12)', () => {
  it('counts refused runs, resets on success, and is due once at the threshold', () => {
    expect(REFUSED_RUNS_BEFORE_NOTICE).toBe(2);
    expect(refusalAfter(0, 'error', true)).toEqual({ refusedRuns: 1, notice: false });
    expect(refusalAfter(1, 'error', true)).toEqual({ refusedRuns: 2, notice: true });
    expect(refusalAfter(2, 'error', true)).toEqual({ refusedRuns: 3, notice: false });
    expect(refusalAfter(1, 'offline', false)).toEqual({ refusedRuns: 1, notice: false });
    expect(refusalAfter(3, 'ok', false)).toEqual({ refusedRuns: 0, notice: false });
  });

  it('raises the notice after two refused runs of the same pending items', async () => {
    const { ApiError } = jest.requireActual('../lib/types/api') as typeof import('../lib/types/api');
    const api = jest.requireMock('../lib/api/practice') as { postPracticeSync: jest.Mock; getPracticeChanges: jest.Mock };
    const { usePracticeStore } = jest.requireActual('../lib/practice/practice-store') as typeof import('../lib/practice/practice-store');
    await usePracticeStore.getState().hydrate();
    usePracticeStore.getState().setStore((s) => upsertPlan(s, createPlan({ id: '0b4a8d4e-5b6e-4d2b-9a51-2f7f2a6c9e11', deedSlug: 'quran', title: 'ورد', unit: 'minutes', amount: 5, activeDaysPerWeek: 7, slots: ['06:00'], createdOn: '2026-10-01' }, '2026-10-01T08:00:00.000Z')));
    api.postPracticeSync.mockRejectedValue(new ApiError({ code: 'VALIDATION_ERROR', message: 'bad', status: 400 }));
    useSyncStatus.setState({ refusedRuns: 0, refusedNotice: false });
    await syncPractice('user-r');
    expect(useSyncStatus.getState().refusedNotice).toBe(false);
    await syncPractice('user-r');
    expect(useSyncStatus.getState().refusedNotice).toBe(true);
    api.postPracticeSync.mockReset();
  });
});
