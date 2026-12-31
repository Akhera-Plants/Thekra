/**
 * Account sync of habits, kinship and settings (docs/plan/2026-10-practice-sync-contract.md §3–§5).
 *
 * - Pending local edits → `POST /v1/me/practice/sync` with practice-core `buildSyncRequest` (since = the last
 *   `serverTime`, at most 500 items), merged back with `applyServerChanges`; repeated until nothing is pending
 *   (a large first sync goes out in batches). Nothing pending → `GET /v1/me/practice?since=` to pull.
 * - Merge rules, versions and tombstones are practice-core's; this file only moves bodies.
 * - The sync body never contains the sin program: practice-core builds it from plans, relatives and settings
 *   only, and `assertNoPrograms` re-checks every body before it leaves.
 * - Another account on this device (a sign-out that did not finish): that copy is wiped first, never shown to and never
 *   uploaded into the new account. A copy linked to no account (a guest's own) is adopted: its bookkeeping is reset so
 *   everything is pushed once. Sign-out itself wipes the device (`usePracticeStore.wipeAll`), so the next account
 *   normally starts empty.
 * - Single-flight; never throws; offline is a normal state. Status for Settings in `useSyncStatus`. A body the server
 *   keeps refusing (a 4xx: the same items go out again each run) raises «تعذّرت مزامنة بعض بياناتك» once (`refusedNotice`).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { applyServerChanges, buildSyncRequest, countChanges, localChanges, ownerRelation, type SyncResponse } from '@thekra/practice-core';
import { getPracticeChanges, postPracticeSync } from '../api/practice';
import { ApiError } from '../types/api';
import { SYNC_META_KEY, parseSyncOwner, usePracticeStore } from './practice-store';
/** Upper bound of POST rounds in one run (500 items each). */
const MAX_ROUNDS = 20;

export type SyncResult = 'ok' | 'offline' | 'error';
export type SyncStatus = 'idle' | 'running' | SyncResult;

export const useSyncStatus = create<{
  status: SyncStatus;
  lastOkAt: string | null;
  /** Runs in a row the server refused the body (a 4xx on what we sent: retrying sends the same thing). */
  refusedRuns: number;
  /** «تعذّرت مزامنة بعض بياناتك» is due: set once per streak of refusals, cleared once shown. */
  refusedNotice: boolean;
}>(() => ({
  status: 'idle',
  lastOkAt: null,
  refusedRuns: 0,
  refusedNotice: false,
}));

/** After this many refused runs in a row the member is told, once (round 9 ش-12): until then it may be one bad moment. */
export const REFUSED_RUNS_BEFORE_NOTICE = 2;

/** Statuses that mean the server read the body and would not take it (not the network, not the session). */
const REFUSED_STATUSES: ReadonlySet<number> = new Set([400, 413, 422]);

/**
 * The refusal count after a run: reset by a run that went through, raised by a refused one, kept otherwise (offline
 * says nothing about the body). `notice` is true on the run that reaches {@link REFUSED_RUNS_BEFORE_NOTICE} only.
 */
export function refusalAfter(refusedRuns: number, result: SyncResult, refused: boolean): { refusedRuns: number; notice: boolean } {
  if (result === 'ok') return { refusedRuns: 0, notice: false };
  if (!refused) return { refusedRuns, notice: false };
  const next = refusedRuns + 1;
  return { refusedRuns: next, notice: next === REFUSED_RUNS_BEFORE_NOTICE };
}

/** Whether the last run ended in a refusal (read by `syncPractice` right after it). */
let lastRunRefused = false;

/** Throws if any key named `programs` appears anywhere in a body about to be sent. */
export function assertNoPrograms(body: unknown): void {
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      for (const [k, child] of Object.entries(v)) {
        if (k === 'programs') throw new Error('A sync body must never contain programs');
        walk(child);
      }
    }
  };
  walk(body);
}

async function loadAccount(): Promise<string | null> {
  try {
    return parseSyncOwner(await AsyncStorage.getItem(SYNC_META_KEY));
  } catch {
    return null;
  }
}

/** Forgets which account this device synced with (sign-out, account deletion: the data is wiped with it). */
export async function clearSyncMeta(): Promise<void> {
  usePracticeStore.setState({ owner: null });
  try {
    await AsyncStorage.removeItem(SYNC_META_KEY);
  } catch {
    // ignore
  }
}

async function ensureAccount(userId: string): Promise<void> {
  const owner = await loadAccount();
  const relation = ownerRelation(owner, userId);
  if (relation === 'same') {
    usePracticeStore.setState({ owner: userId });
    return;
  }
  // Another account's copy must not be shown to, or uploaded into, this account.
  if (relation === 'other') await usePracticeStore.getState().wipeAll();
  // New account for this device: the server holds none of our items yet.
  usePracticeStore.getState().setStore((s) => ({ ...s, sync: { lastSyncedAt: null, acked: {} } }));
  await AsyncStorage.setItem(SYNC_META_KEY, JSON.stringify({ userId }));
  usePracticeStore.setState({ owner: userId });
}

function apply(response: SyncResponse): void {
  const { store } = usePracticeStore.getState();
  const next = applyServerChanges(store, response); // throws on a response without serverTime
  usePracticeStore.getState().setStore(() => next);
}

/** Items waiting to be sent. */
export function pendingCount(): number {
  return countChanges(localChanges(usePracticeStore.getState().store));
}

async function run(userId: string): Promise<SyncResult> {
  lastRunRefused = false;
  const state = usePracticeStore.getState();
  if (!state.hydrated) await state.hydrate();
  try {
    await ensureAccount(userId);
    let pending = pendingCount();
    if (pending === 0) {
      apply(await getPracticeChanges(usePracticeStore.getState().store.sync.lastSyncedAt));
      return 'ok';
    }
    for (let round = 0; round < MAX_ROUNDS && pending > 0; round++) {
      const body = buildSyncRequest(usePracticeStore.getState().store);
      assertNoPrograms(body);
      apply(await postPracticeSync(body));
      const next = pendingCount();
      if (next >= pending) break; // no progress (e.g. items the server would not take): try again next run
      pending = next;
    }
    return 'ok';
  } catch (e) {
    if (e instanceof ApiError && (e.status === 0 || e.code === 'NETWORK_ERROR')) return 'offline';
    lastRunRefused = e instanceof ApiError && REFUSED_STATUSES.has(e.status);
    return 'error';
  }
}

let inFlight: Promise<SyncResult> | null = null;

export function syncPractice(userId: string): Promise<SyncResult> {
  if (!inFlight) {
    useSyncStatus.setState({ status: 'running' });
    inFlight = run(userId)
      .then((result) => {
        useSyncStatus.setState((s) => {
          const refusal = refusalAfter(s.refusedRuns, result, lastRunRefused);
          return {
            status: result,
            lastOkAt: result === 'ok' ? new Date().toISOString() : s.lastOkAt,
            refusedRuns: refusal.refusedRuns,
            refusedNotice: s.refusedNotice || refusal.notice,
          };
        });
        return result;
      })
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}
