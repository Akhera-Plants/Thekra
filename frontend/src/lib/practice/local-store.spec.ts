import { afterEach, describe, expect, it } from 'vitest';
import { startProgram, updateSettings } from '@thekra/practice-core';
import {
  PENDING_PROGRAM_KEY,
  STORE_KEY,
  getPracticeSnapshot,
  parsePrefs,
  pendingOwnSin,
  plannedNotificationPrefs,
  practiceAccess,
  resetPracticeSnapshotForTests,
  setPendingOwnSin,
  setPendingProgram,
  signInReminderDue,
  takePendingProgram,
  updatePrefs,
  updateStore,
  wipeLocalPractice,
  wipeSinPrograms,
} from './local-store';

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

function installWindow(storage: unknown, session: unknown = new MemoryStorage()): void {
  (globalThis as { window?: unknown }).window = {
    get localStorage() {
      if (storage === 'throw') throw new Error('SecurityError');
      return storage;
    },
    get sessionStorage() {
      if (storage === 'throw') throw new Error('SecurityError');
      return session;
    },
    addEventListener() {},
    removeEventListener() {},
  };
}

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
  resetPracticeSnapshotForTests();
});

describe('practice local store', () => {
  it('saves through practice-core and reads it back', () => {
    const storage = new MemoryStorage();
    installWindow(storage);
    updateStore((store) => updateSettings(store, { hijriOffset: -1 }));
    expect(JSON.parse(storage.getItem(STORE_KEY) ?? '{}').settings.hijriOffset).toBe(-1);
    resetPracticeSnapshotForTests();
    expect(getPracticeSnapshot()).toMatchObject({ persistent: true, store: { settings: { hijriOffset: -1 } } });
  });

  it('keeps working in memory when storage throws', () => {
    installWindow('throw');
    expect(getPracticeSnapshot().persistent).toBe(false);
    updatePrefs(() => ({ kinshipNamesInCalendar: true }));
    expect(getPracticeSnapshot().prefs.kinshipNamesInCalendar).toBe(true);
  });

  it('wipes every sin program and the pending hand-off at once', () => {
    const storage = new MemoryStorage();
    installWindow(storage);
    setPendingProgram('ghibah');
    updateStore((store) => ({
      ...store,
      programs: [startProgram({ sinSlug: 'ghibah', category: 'haqq_ibad', hardToLeaveAtOnce: false, startedOn: '2026-10-28' })],
    }));
    // Never in clear: the plain store names no sin (sealing is covered in local-store-sealed.spec.ts).
    expect(storage.getItem(STORE_KEY)).not.toContain('ghibah');
    wipeSinPrograms();
    expect(storage.getItem(STORE_KEY)).not.toContain('ghibah');
    expect(storage.getItem(PENDING_PROGRAM_KEY)).toBeNull();
    expect(getPracticeSnapshot().store.programs).toEqual([]);
  });

  it('hands the pending program over once', () => {
    installWindow(new MemoryStorage());
    setPendingProgram('ghadab');
    expect(takePendingProgram()).toBe('ghadab');
    expect(takePendingProgram()).toBeNull();
  });

  it('keeps the pending program for this tab only, never in localStorage (أ-19)', () => {
    const local = new MemoryStorage();
    const session = new MemoryStorage();
    installWindow(local, session);
    setPendingProgram('ghibah');
    expect(local.getItem(PENDING_PROGRAM_KEY)).toBeNull();
    expect(session.getItem(PENDING_PROGRAM_KEY)).toBe('ghibah');
    expect(takePendingProgram()).toBe('ghibah');
    expect(session.getItem(PENDING_PROGRAM_KEY)).toBeNull();
  });

  it('removes a pending program an older version left in localStorage', () => {
    const local = new MemoryStorage();
    local.setItem(PENDING_PROGRAM_KEY, 'ghibah');
    installWindow(local);
    takePendingProgram();
    expect(local.getItem(PENDING_PROGRAM_KEY)).toBeNull();
  });

  it('drops unknown or invalid preference fields and hands over the old free-minutes value', () => {
    expect(parsePrefs('{"freeMinutesPerDay":-5,"kinshipNamesInCalendar":"yes","x":1}')).toEqual({ prefs: {} });
    expect(parsePrefs('not json')).toEqual({ prefs: {} });
    expect(parsePrefs('{"showHijri":true}')).toEqual({ prefs: { showHijri: true } });
    expect(parsePrefs('{"showHijri":"yes"}')).toEqual({ prefs: {} });
    expect(parsePrefs('{"freeMinutesPerDay":180,"kinshipNamesInCalendar":true,"syncedUserId":"u1"}')).toEqual({
      prefs: { kinshipNamesInCalendar: true, syncedUserId: 'u1' },
      legacyFreeMinutes: 180,
    });
  });

  it('keeps the chosen strategies when the strategy reminder is off, and plans none', () => {
    const raw = JSON.stringify({ strategyReminders: false, notify: { strategies: ['start-tiny'], strategyTime: '10:00' } });
    const { prefs } = parsePrefs(raw);
    expect(prefs.strategyReminders).toBe(false);
    expect(prefs.notify?.strategies).toEqual(['start-tiny']);
    expect(plannedNotificationPrefs(prefs).strategies).toEqual([]);
    // Absent or anything but `false` = on: the chosen strategies are planned.
    for (const value of [undefined, true, 'no', 0]) {
      const on = parsePrefs(JSON.stringify({ strategyReminders: value, notify: { strategies: ['start-tiny'] } })).prefs;
      expect(on.strategyReminders).toBeUndefined();
      expect(plannedNotificationPrefs(on).strategies).toEqual(['start-tiny']);
    }
  });

  it('upgrades a v1 device copy: v2 store, UUID plan ids with the habit key kept, free minutes in settings', () => {
    const storage = new MemoryStorage();
    const v1Plan = {
      id: 'quran-wird',
      deedSlug: 'quran',
      title: 'ورد القرآن',
      unit: 'minutes',
      amount: 5,
      activeDaysPerWeek: 3,
      slots: ['06:00'],
      createdOn: '2026-10-01',
      amountChangedOn: '2026-10-01',
      log: { '2026-10-27': 5 },
    };
    storage.setItem(
      STORE_KEY,
      JSON.stringify({ v: 1, plans: [v1Plan], relatives: [], programs: [], settings: { hijriOffset: 1 } }),
    );
    storage.setItem('thekra.practice.prefs.v1', JSON.stringify({ freeMinutesPerDay: 90 }));
    installWindow(storage);
    const { store, prefs } = getPracticeSnapshot();
    expect(store.v).toBe(2);
    expect(store.plans[0]?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(store.plans[0]).toMatchObject({ habitKey: 'quran-wird', log: { '2026-10-27': 5 } });
    expect(store.plans[0]?.updatedAt).toBeTruthy();
    expect(store.settings).toMatchObject({ hijriOffset: 1, freeMinutesPerDay: 90 });
    expect(store.settings.updatedAt).toBeTruthy();
    expect(prefs).toEqual({});
    // Saved once, so other tabs and the next load read v2.
    expect(JSON.parse(storage.getItem(STORE_KEY) ?? '{}').v).toBe(2);
    expect(storage.getItem('thekra.practice.prefs.v1')).toBe('{}');
  });
});

describe('guest sign-in reminder (local-first, owner 2026-12-11)', () => {
  const now = new Date('2026-12-11T12:00:00.000Z');

  it('is due when never shown, seven days after the last time, or when the clock went back', () => {
    expect(signInReminderDue(undefined, now)).toBe(true);
    expect(signInReminderDue('2026-12-04T12:00:00.000Z', now)).toBe(true);
    expect(signInReminderDue('2026-12-05T12:00:00.000Z', now)).toBe(false);
    expect(signInReminderDue('2026-12-12T12:00:00.000Z', now)).toBe(true);
  });

  it('keeps a valid last-shown time in the prefs and drops anything else', () => {
    expect(parsePrefs('{"signInReminderAt":"2026-12-04T12:00:00.000Z"}').prefs).toEqual({ signInReminderAt: '2026-12-04T12:00:00.000Z' });
    expect(parsePrefs('{"signInReminderAt":"soon"}').prefs).toEqual({});
    expect(parsePrefs('{"signInReminderAt":5}').prefs).toEqual({});
  });
});

describe('practiceAccess', () => {
  it('blocks a store linked to an account when nobody is signed in', () => {
    expect(practiceAccess('user-a', null)).toBe('signIn');
  });

  it('waits for the session before showing a store linked to an account', () => {
    expect(practiceAccess('user-a', undefined)).toBe('pending');
  });

  it('opens a store that belongs to no account, with or without a session', () => {
    expect(practiceAccess(undefined, null)).toBe('open');
    expect(practiceAccess(undefined, undefined)).toBe('open');
    expect(practiceAccess(undefined, 'user-a')).toBe('open');
    expect(practiceAccess('', null)).toBe('open');
  });

  it('opens the store for its own account', () => {
    expect(practiceAccess('user-a', 'user-a')).toBe('open');
  });

  it('leaves another account to the sync, which removes that copy before it pulls', () => {
    expect(practiceAccess('user-a', 'user-b')).toBe('open');
  });

  it('treats a store holding «تخفَّف» programs as an account’s, even before its first sync', () => {
    expect(practiceAccess(undefined, null, true)).toBe('signIn');
    expect(practiceAccess(undefined, undefined, true)).toBe('pending');
    expect(practiceAccess(undefined, 'user-a', true)).toBe('open');
  });
});

describe('«ذنب آخر» hand-off', () => {
  afterEach(() => {
    resetPracticeSnapshotForTests();
  });

  it('is held in memory only and cleared with the device data', async () => {
    setPendingOwnSin('اسم');
    expect(pendingOwnSin()).toBe('اسم');
    await wipeLocalPractice().catch(() => undefined);
    expect(pendingOwnSin()).toBeNull();
  });
});
