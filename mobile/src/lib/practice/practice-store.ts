/**
 * On-device practice state (Zustand). The practice-core Store v2 (plans, relatives, sin programs, settings,
 * tombstones, sync bookkeeping) is persisted as practice-core `serializeStore` JSON in AsyncStorage under
 * `thekra.practice.v1` (the key name is kept; `parseStore` upgrades a v1 envelope to v2). The app-only prefs
 * live under `thekra.practice.prefs.v1`.
 *
 * Every edit goes through practice-core's store helpers (`updatePlan`, `upsertPlan`, `deletePlan`,
 * `upsertRelative`, `updateRelative`, `deleteRelative`, `undoContact`, `updateSettings`) inside `setStore`, so
 * `updatedAt` and the tombstones that sync needs stay right.
 *
 * Privacy (owner round 8, Q1): the sin programs live in memory in this store, but on the device they are ALWAYS sealed:
 * AsyncStorage holds them only as `thekra.practice.sin.v1` (practice-core `sealForDevice`, AES-256-GCM under a key made
 * on this device and kept in the keystore, device-key.ts); the plain store text carries none. Programs an older version
 * wrote in clear are sealed once at the next start. Sign-out wipes everything (`wipeAll`), the key included. They
 * leave the device only sealed in the vault (vault-runner.ts); sync bodies are built by practice-core
 * `buildSyncRequest`, which has no programs. Never log the store.
 */

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  VaultLockedError,
  adoptHeartReviewDay,
  emptyHeart,
  emptyStore,
  openFromDevice,
  parseHeart,
  parseStore,
  sealForDevice,
  serializeHeart,
  serializeStore,
  splitPrograms,
  todayFrom,
  updateSettings,
  type HeartData,
  type SinProgram,
  type Store,
} from '@thekra/practice-core';
import { forgetDeviceKey, getDeviceKey } from './device-key';
import { DEFAULT_PREFS, PREFS_KEY, legacyPrefs, parsePrefs, type PracticePrefs } from './prefs';
import { ONBOARDING_KEY } from './onboarding-flag';

export const STORE_KEY = 'thekra.practice.v1';
/** The sin programs, sealed with the device key (`device-key.ts`). The plain store never carries them. */
export const SIN_KEY = 'thekra.practice.sin.v1';
/** «المقامات» (practice-core `HeartData`): «نية اليوم», reviews, pledges. Device-local, never synced. */
export const HEART_KEY = 'thekra.practice.heart.v1';
/**
 * Where «تابع من حيث توقفت» kept the last text opened in each list (beta notes, 2026-12). The feature gave way to the
 * read filter (owner round 8, Q4); the key is only removed, with the rest, by `wipeAll`.
 */
export const LEGACY_READING_SPOTS_KEY = 'thekra.reading-spots.v1';
/** The account this device's copy was synced with (`{ userId }`, sync-runner.ts); absent = a guest's own copy. */
export const SYNC_META_KEY = 'thekra.practice.sync.v1';

/** The account id kept under {@link SYNC_META_KEY}, or null (none, or unreadable). */
export function parseSyncOwner(raw: string | null): string | null {
  try {
    const meta = raw ? (JSON.parse(raw) as { userId?: unknown }) : null;
    return typeof meta?.userId === 'string' && meta.userId.length > 0 ? meta.userId : null;
  } catch {
    return null;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One-time migration of data written by the first app version (before Store v2 / the sync contract):
 * plan ids were catalog habit keys and relative ids were not UUIDs, but the server uses the client id as a
 * global primary key. Such ids get a fresh UUID (the habit key moves to `habitKey`), the reminder rule kept in
 * prefs moves to `plan.rule`, and the free minutes move to the settings. These items were never synced (that
 * API did not exist), so no tombstone is written for the old ids.
 */
export function migrateLegacy(store: Store, rawPrefs: unknown, newId: () => string): { store: Store; changed: boolean } {
  const legacy = legacyPrefs(rawPrefs);
  let changed = false;
  const plans = store.plans.map((p) => {
    if (UUID_RE.test(p.id)) return p;
    changed = true;
    const rule = p.rule ?? legacy.planRules[p.id];
    return { ...p, id: newId(), habitKey: p.habitKey ?? p.id, ...(rule ? { rule } : {}) };
  });
  const relatives = store.relatives.map((r) => {
    if (UUID_RE.test(r.id)) return r;
    changed = true;
    return { ...r, id: newId() };
  });
  let next: Store = changed ? parseStore({ ...store, plans, relatives }) : store;
  if (legacy.freeMinutesPerDay !== null && next.settings.freeMinutesPerDay === undefined) {
    next = updateSettings(next, { freeMinutesPerDay: legacy.freeMinutesPerDay });
    changed = true;
  }
  return { store: next, changed };
}

interface PracticeState {
  hydrated: boolean;
  store: Store;
  prefs: PracticePrefs;
  heart: HeartData;
  /**
   * The account this copy belongs to ({@link SYNC_META_KEY}), null for a guest's own. Read with the store, so a screen
   * never shows an account's data before it knows whose it is; sync-runner.ts keeps it in step.
   */
  owner: string | null;
  hydrate: () => Promise<void>;
  /** Applies `fn` (practice-core heart helpers) and persists. Errors from invalid edits are swallowed. */
  setHeart: (fn: (h: HeartData) => HeartData) => void;
  /** Applies `fn` (practice-core store helpers) and persists. Errors from invalid edits are swallowed. */
  setStore: (fn: (s: Store) => Store) => void;
  setPrefs: (fn: (p: PracticePrefs) => PracticePrefs) => void;
  /** Removes every sin program, check-in and note from this device now (local part of the wipe). */
  wipePrograms: () => Promise<void>;
  /**
   * Sign-out, account deletion and a switch to another account: removes everything personal (habits, relatives, programs,
   * reviews, messages, where the reader stopped in each list, the sealed copy and its key) and the link to the account. Device preferences stay, except the sin-related ones.
   */
  wipeAll: () => Promise<void>;
  /**
   * The one-time move of this device's old review day into the synced settings (beta notes 2026-12, practice-core
   * `adoptHeartReviewDay`). Run at hydrate for a guest's own copy, and after a successful sync for an account's, so
   * it never replaces newer settings from the account.
   */
  adoptReviewDay: () => void;
}

let writeChain: Promise<void> = Promise.resolve();
/** Programs written by an older version still sit in clear in the plain store, until they are sealed once. */
let plainPending = false;

function persist(key: string, value: string): Promise<void> {
  writeChain = writeChain.then(() => AsyncStorage.setItem(key, value)).catch(() => undefined);
  return writeChain;
}

/** The plain store text: never the programs (unless an old clear copy is still waiting to be sealed). */
function plainStoreText(store: Store): string {
  return serializeStore(plainPending ? store : splitPrograms(store).rest);
}

/** Seals the programs with the device key and stores them (removes the copy when there are none). Never throws. */
function persistPrograms(programs: readonly SinProgram[]): Promise<void> {
  writeChain = writeChain
    .then(async () => {
      if (programs.length === 0) {
        await AsyncStorage.removeItem(SIN_KEY);
        return;
      }
      const key = await getDeviceKey(true);
      if (!key) return;
      await AsyncStorage.setItem(SIN_KEY, sealForDevice(programs, key));
    })
    .catch(() => undefined); // not sealed: the programs stay in memory this session, never written in clear
  return writeChain;
}

/** The programs in the sealed copy: [] when there is none, the key is gone or the data is damaged (it is then dropped). */
async function readSealedPrograms(raw: string | null): Promise<{ programs: SinProgram[]; keep: boolean }> {
  if (!raw) return { programs: [], keep: false };
  try {
    const key = await getDeviceKey(false);
    if (!key) {
      await AsyncStorage.removeItem(SIN_KEY);
      return { programs: [], keep: false };
    }
    return { programs: openFromDevice(raw, key), keep: true };
  } catch (e) {
    if (e instanceof VaultLockedError || (e instanceof Error && e.name === 'VaultError')) await AsyncStorage.removeItem(SIN_KEY).catch(() => undefined);
    return { programs: [], keep: false };
  }
}

export function today(): string {
  return todayFrom(new Date());
}

let idFactory: () => string = () => {
  // Lazy so that Jest can import this module without the native expo-crypto module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { newId } = require('../crypto/install') as typeof import('../crypto/install');
  return newId();
};

/** Id generator for new plans and relatives (UUID v4 from expo-crypto). Tests may replace it. */
export function newPracticeId(): string {
  return idFactory();
}

export function setIdFactory(fn: () => string): void {
  idFactory = fn;
}

/**
 * The sin chosen on a sin page («ابدأ برنامج الترك»), handed to the sin-program chooser. Memory only: never
 * persisted and never in a route param, so no URL, history entry or file names the sin (roadmap §0.2).
 */
let pendingProgramSlug: string | null = null;

export function setPendingProgram(slug: string | null): void {
  pendingProgramSlug = slug;
}

export function pendingProgram(): string | null {
  return pendingProgramSlug;
}

/**
 * «ذنب غير موجود في القائمة»: the name the member typed on the sins list, handed to the sin-program chooser. Memory
 * only, like {@link setPendingProgram}: never persisted, never in a route param; the name is kept only inside the
 * program it starts (the vault).
 */
let pendingOwnSinName: string | null = null;

export function setPendingOwnSin(name: string | null): void {
  pendingOwnSinName = name;
}

export function pendingOwnSin(): string | null {
  return pendingOwnSinName;
}

/**
 * Where «لحظة مجاهدة» was opened from, in memory only (never persisted, never a route param): a sin page passes its slug
 * (the screen then uses that sin's program only if the user follows it, and nothing personal otherwise); «ورد اليوم»
 * and «تخفَّف» pass `null` (the program in focus, practice-core `momentProgram`). `undefined` when nothing was handed.
 */
let momentSourceSlug: string | null | undefined;

export function setMomentSource(slug: string | null): void {
  momentSourceSlug = slug;
}

export function momentSource(): string | null | undefined {
  return momentSourceSlug;
}

export const usePracticeStore = create<PracticeState>((set, get) => ({
  hydrated: false,
  store: emptyStore(),
  prefs: { ...DEFAULT_PREFS },
  heart: emptyHeart(),
  owner: null,

  hydrate: async () => {
    if (get().hydrated) return;
    let store = emptyStore();
    let prefs = parsePrefs(null);
    let rawPrefs: string | null = null;
    let heart = emptyHeart();
    let rawSin: string | null = null;
    let owner: string | null = null;
    try {
      const [rawStore, p, rawHeart, sealed, rawMeta] = await Promise.all([
        AsyncStorage.getItem(STORE_KEY),
        AsyncStorage.getItem(PREFS_KEY),
        AsyncStorage.getItem(HEART_KEY),
        AsyncStorage.getItem(SIN_KEY),
        AsyncStorage.getItem(SYNC_META_KEY),
      ]);
      rawSin = sealed;
      owner = parseSyncOwner(rawMeta);
      rawPrefs = p;
      if (rawHeart) heart = parseHeart(rawHeart);
      if (rawStore) store = parseStore(rawStore);
      if (rawPrefs) prefs = parsePrefs(rawPrefs);
    } catch {
      // Unreadable storage: start empty rather than crash.
    }
    const migrated = migrateLegacy(store, rawPrefs, newPracticeId);
    let next = migrated.store;
    let rewrite = migrated.changed;
    if (next.programs.length > 0) {
      // An older version wrote the programs in clear: seal them now; the clear copy goes only once the sealed one is saved.
      try {
        const key = await getDeviceKey(true);
        if (key) {
          await AsyncStorage.setItem(SIN_KEY, sealForDevice(next.programs, key));
          rewrite = true;
        } else plainPending = true;
      } catch {
        plainPending = true; // not sealed: nothing is lost, the next start tries again
      }
    } else {
      const sealed = await readSealedPrograms(rawSin);
      if (sealed.programs.length > 0) next = { ...next, programs: sealed.programs };
    }
    set({ hydrated: true, store: next, prefs, heart, owner });
    if (rewrite) {
      void persist(STORE_KEY, plainStoreText(next));
      void persist(PREFS_KEY, JSON.stringify(prefs));
    }
    if (owner === null) get().adoptReviewDay();
  },

  adoptReviewDay: () => {
    const moved = adoptHeartReviewDay(get().store, get().heart);
    if (!moved) return;
    get().setStore(() => moved.store);
    get().setHeart(() => moved.heart);
  },

  setStore: (fn) => {
    let next: Store;
    try {
      next = parseStore(fn(get().store));
    } catch {
      return; // an invalid edit (the helpers throw RangeError) changes nothing
    }
    const before = get().store.programs;
    set({ store: next });
    void persist(STORE_KEY, plainStoreText(next));
    if (!plainPending && JSON.stringify(before) !== JSON.stringify(next.programs)) void persistPrograms(next.programs);
  },

  setHeart: (fn) => {
    let next: HeartData;
    try {
      next = parseHeart(serializeHeart(fn(get().heart)));
    } catch {
      return;
    }
    set({ heart: next });
    void persist(HEART_KEY, serializeHeart(next));
  },

  setPrefs: (fn) => {
    const next = parsePrefs(fn(get().prefs));
    set({ prefs: next });
    void persist(PREFS_KEY, JSON.stringify(next));
  },

  wipePrograms: async () => {
    const next: Store = { ...get().store, programs: [] };
    const prefs: PracticePrefs = { ...get().prefs, sinReminders: false, rememberVaultKey: false };
    pendingProgramSlug = null;
    pendingOwnSinName = null;
    momentSourceSlug = undefined;
    plainPending = false;
    set({ store: next, prefs });
    await persist(STORE_KEY, serializeStore(next));
    await persist(PREFS_KEY, JSON.stringify(prefs));
    await persistPrograms([]);
  },

  wipeAll: async () => {
    const prefs: PracticePrefs = { ...get().prefs, sinReminders: false, sinScreenCapture: false, rememberVaultKey: false, genderPostponed: false, deviceFastingQada: null };
    pendingProgramSlug = null;
    pendingOwnSinName = null;
    momentSourceSlug = undefined;
    plainPending = false;
    set({ store: emptyStore(), heart: emptyHeart(), prefs });
    // A write that was already queued finishes first; then every key goes, and the device key last.
    await writeChain.catch(() => undefined);
    // The onboarding mark goes too: the next account on this device gets the start steps (round 9, ر5).
    await Promise.all([STORE_KEY, HEART_KEY, SIN_KEY, LEGACY_READING_SPOTS_KEY, ONBOARDING_KEY].map((k) => AsyncStorage.removeItem(k).catch(() => undefined)));
    await persist(PREFS_KEY, JSON.stringify(prefs));
    await forgetDeviceKey();
  },
}));
