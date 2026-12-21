import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_NOTIFICATION_PREFS, makeIntention, reviewDayOf, setHeartPrefs } from '@thekra/practice-core';
import { HEART_KEY, adoptDeviceReviewDay, getHeartSnapshot, resetHeartForTests, updateHeart } from './heart-store';
import { getPracticeSnapshot, notificationPrefsOf, parsePrefs, resetPracticeSnapshotForTests } from './local-store';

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

function installWindow(storage: unknown): void {
  (globalThis as { window?: unknown }).window = {
    get localStorage() {
      if (storage === 'throw') throw new Error('SecurityError');
      return storage;
    },
    addEventListener() {},
    removeEventListener() {},
  };
}

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
  resetHeartForTests();
  resetPracticeSnapshotForTests();
});

describe('heart store (device-local «المقامات»)', () => {
  it('saves and reads back through practice-core', () => {
    const storage = new MemoryStorage();
    installWindow(storage);
    updateHeart((h) => makeIntention(setHeartPrefs(h, { intention: true }), { date: '2026-10-28', planIds: ['a'], pledge: 'سطر' }));
    expect(JSON.parse(storage.getItem(HEART_KEY) ?? '{}').intentions[0].pledge).toBe('سطر');
    resetHeartForTests();
    expect(getHeartSnapshot().prefs.intention).toBe(true);
  });

  it('moves the old device review day into the synced settings once (beta notes 2026-12)', () => {
    installWindow(new MemoryStorage());
    updateHeart((h) => setHeartPrefs(h, { reviewDay: 4 }));
    adoptDeviceReviewDay();
    expect(reviewDayOf(getPracticeSnapshot().store)).toBe(4);
    expect(getHeartSnapshot().prefs.reviewDay).toBe(5);
    const settings = getPracticeSnapshot().store.settings;
    adoptDeviceReviewDay();
    expect(getPracticeSnapshot().store.settings).toBe(settings);
  });

  it('keeps working in memory when storage throws', () => {
    installWindow('throw');
    updateHeart((h) => setHeartPrefs(h, { pledges: true }));
    expect(getHeartSnapshot().prefs.pledges).toBe(true);
  });
});

describe('notification prefs on the web', () => {
  it('defaults until set, and parses defensively', () => {
    expect(notificationPrefsOf({})).toEqual(DEFAULT_NOTIFICATION_PREFS);
    const { prefs } = parsePrefs(JSON.stringify({ notify: { eveningNudge: true, eveningTime: 'x' } }));
    expect(notificationPrefsOf(prefs)).toEqual({ ...DEFAULT_NOTIFICATION_PREFS, eveningNudge: true });
  });
});
