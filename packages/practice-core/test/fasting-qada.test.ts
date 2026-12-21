import { describe, expect, it } from 'vitest';
import {
  addDays,
  adoptDeviceFastingQada,
  applyServerChanges,
  countChanges,
  daysUntilRamadan,
  emptyStore,
  FASTING_QADA_OWED_MAX,
  localChanges,
  logFastingDays,
  parseFastingQada,
  parseStore,
  serializeStore,
  setFastingQada,
  settingsContent,
  validateFastingQada,
  withFastingOwed,
  type SyncResponse,
} from '../src/index.js';

const TODAY = '2026-12-21';
const at = (minute: number) => `2026-12-21T08:${String(minute).padStart(2, '0')}:00.000Z`;
const RECORD = { owed: 10, done: 3, startedOn: TODAY };

function response(settings: SyncResponse['settings'], serverTime = at(50)): SyncResponse {
  return { serverTime, settings, plans: [], logs: [], relatives: [], contacts: [] };
}

describe('«قضاء الصيام» record', () => {
  it('parses defensively and holds done at owed', () => {
    expect(parseFastingQada(RECORD)).toEqual(RECORD);
    expect(parseFastingQada({ owed: 4, done: 9, startedOn: TODAY })).toEqual({ owed: 4, done: 4, startedOn: TODAY });
    const bad = [null, [], 'x', { owed: 0, done: 0, startedOn: TODAY }, { owed: FASTING_QADA_OWED_MAX + 1, done: 0, startedOn: TODAY }, { owed: 2.5, done: 0, startedOn: TODAY }, { owed: 3, done: -1, startedOn: TODAY }, { owed: 3, done: 0, startedOn: '2026-13-01' }];
    for (const raw of bad) expect(parseFastingQada(raw)).toBeNull();
  });

  it('validates what the server stores: done above owed is refused', () => {
    expect(validateFastingQada(RECORD)).toBeNull();
    expect(validateFastingQada({ owed: 4, done: 9, startedOn: TODAY })).toMatch(/done/);
    expect(validateFastingQada({ owed: 0, done: 0, startedOn: TODAY })).toMatch(/owed/);
    expect(validateFastingQada('x')).toMatch(/object/);
  });

  it('starts, changes the owed days and logs made-up days within 0…owed', () => {
    expect(withFastingOwed(null, 6, TODAY)).toEqual({ owed: 6, done: 0, startedOn: TODAY });
    const later = { owed: 8, done: 4, startedOn: '2026-01-01' };
    expect(withFastingOwed(later, 3, TODAY)).toEqual({ owed: 3, done: 3, startedOn: '2026-01-01' });
    expect(withFastingOwed(later, 0, TODAY)).toBeNull();
    const plus = logFastingDays({ owed: 2, done: 1, startedOn: TODAY }, 1);
    expect(plus.done).toBe(2);
    expect(logFastingDays(plus, 1)).toBe(plus);
    expect(logFastingDays(plus, -5).done).toBe(0);
  });

  it('counts the days to Ramadan, and none during it', () => {
    const n = daysUntilRamadan(TODAY, 0);
    expect(n).toBeGreaterThan(0);
    const first = addDays(TODAY, n ?? 0);
    expect(daysUntilRamadan(first, 0)).toBeNull();
  });
});

describe('«قضاء الصيام» syncs with the settings (owner round 8, R7)', () => {
  it('is kept in the store and sent with the settings; removing it sends null', () => {
    let s = setFastingQada(emptyStore(), RECORD, at(1));
    expect(parseStore(serializeStore(s)).settings.fastingQada).toEqual(RECORD);
    expect(localChanges(s).settings?.fastingQada).toEqual(RECORD);
    s = setFastingQada(s, null, at(2));
    expect(s.settings.fastingQada).toBeUndefined();
    expect(localChanges(s).settings?.fastingQada).toBeNull();
    expect(() => setFastingQada(s, { owed: 2, done: 5, startedOn: TODAY })).toThrow();
  });

  it('reaches another device, and the newer edit wins, like the prayer plan', () => {
    const phone = setFastingQada(emptyStore(), RECORD, at(1));
    const sent = localChanges(phone).settings ?? null;
    const browser = applyServerChanges(emptyStore(), response(sent));
    expect(browser.settings.fastingQada).toEqual(RECORD);
    // The browser logs a day later than the phone's last edit: its version wins on the phone.
    const logged = setFastingQada(browser, logFastingDays(RECORD, 1), at(5));
    const back = applyServerChanges(phone, response(localChanges(logged).settings ?? null));
    expect(back.settings.fastingQada?.done).toBe(4);
    // An older version from the server does not overwrite a newer local edit.
    const newer = setFastingQada(phone, logFastingDays(RECORD, 2), at(9));
    expect(applyServerChanges(newer, response(sent)).settings.fastingQada?.done).toBe(5);
  });

  it('reads a server that does not know the field (absent) as none, and holds the echo as acked', () => {
    const s = setFastingQada(emptyStore(), RECORD, at(1));
    const sent = localChanges(s).settings;
    const acked = applyServerChanges(s, response(sent ? { ...sent } : null));
    expect(countChanges(localChanges(acked))).toBe(0);
    expect(applyServerChanges(emptyStore(), response({ hijriOffset: 0, reminderTimes: [], freeMinutesPerDay: null, clientUpdatedAt: at(3) })).settings.fastingQada).toBeUndefined();
  });

  it('keeps the settings content of members without it, so older acks still match', () => {
    expect(settingsContent({ hijriOffset: 0, fastingQada: null })).toBe('{"hijriOffset":0,"reminderTimes":[],"freeMinutesPerDay":null}');
    expect(settingsContent({ hijriOffset: 0, fastingQada: { startedOn: TODAY, done: 3, owed: 10 } })).toBe(
      `{"hijriOffset":0,"reminderTimes":[],"freeMinutesPerDay":null,"fastingQada":{"owed":10,"done":3,"startedOn":"${TODAY}"}}`,
    );
  });

  it('adopts a device-only record once, never over the synced one', () => {
    const adopted = adoptDeviceFastingQada(emptyStore(), RECORD, at(1));
    expect(adopted.settings.fastingQada).toEqual(RECORD);
    expect(localChanges(adopted).settings?.fastingQada).toEqual(RECORD);
    const synced = setFastingQada(emptyStore(), { owed: 5, done: 1, startedOn: TODAY }, at(1));
    expect(adoptDeviceFastingQada(synced, RECORD, at(2))).toBe(synced);
    const empty = emptyStore();
    expect(adoptDeviceFastingQada(empty, null)).toBe(empty);
    expect(adoptDeviceFastingQada(empty, { owed: 'ten' })).toBe(empty);
  });
});
