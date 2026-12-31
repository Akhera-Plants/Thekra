/**
 * The encrypted sin vault on mobile: practice-core seal/open round trip (low iteration count for speed), the
 * program merge between devices, the getRandomValues requirement (Hermes needs expo-crypto), and the wipe:
 * local data + server vault + keystore key.
 */

import {
  MIN_VAULT_ITERATIONS,
  VaultError,
  VaultLockedError,
  checkIn,
  deriveKey,
  newSalt,
  openPrograms,
  sealPrograms,
  startProgram,
  unlockVault,
} from '@thekra/practice-core';

const mockStorage = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockStorage.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockStorage.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockStorage.delete(k);
  }),
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  canUseBiometricAuthentication: jest.fn(() => true),
  setItemAsync: jest.fn(async () => undefined),
  getItemAsync: jest.fn(async () => null),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  AppState: { currentState: 'active', addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}));
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(async () => 3),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));
jest.mock('../lib/api/practice', () => ({
  deleteSinVault: jest.fn(async () => undefined),
  getSinVault: jest.fn(async () => null),
  putSinVault: jest.fn(async () => ({ version: 1 })),
}));

import * as SecureStore from 'expo-secure-store';
import { deleteSinVault, getSinVault, putSinVault } from '../lib/api/practice';
import { hasSecureRandom, installGetRandomValues } from '../lib/crypto/random';
import { usePracticeStore } from '../lib/practice/practice-store';
import { mergePrograms } from '../lib/practice/vault-merge';
import {
  VAULT_KEY_STORE,
  createVaultWithCode,
  lockVault,
  coverAfterOpen,
  openWithDevice,
  useVaultState,
  wipeSinProgramEverywhere,
} from '../lib/practice/vault-runner';

const LOW = 1000; // tests only; the app and the server use ≥ 210,000

function program() {
  const at = '2026-10-27T20:00:00.000Z';
  let p = startProgram({ sinSlug: 'nazar-shashat', category: 'haqq_allah', hardToLeaveAtOnce: true, startedOn: '2026-10-20' }, at);
  p = checkIn(p, '2026-10-26', 'held', undefined, at);
  return checkIn(p, '2026-10-27', 'weak', 'ملاحظة خاصة', at);
}

describe('vault round trip', () => {
  it('seals and opens with the same code; the ciphertext has no clear text', () => {
    const salt = newSalt();
    const key = deriveKey('رمزي-السري', salt, LOW);
    const sealed = sealPrograms([program()], key);
    const raw = JSON.stringify(sealed);
    expect(raw).not.toContain('nazar');
    expect(raw).not.toContain('ملاحظة');
    expect(openPrograms(sealed, deriveKey('رمزي-السري', salt, LOW))).toEqual([program()]);
    // Another device: unlockVault derives the key from the vault's own salt and iterations (never below the minimum).
    expect(() => unlockVault({ ...sealed, salt, kdf: 'pbkdf2-sha256', iterations: LOW }, 'رمزي-السري')).toThrow(VaultError);
    const real = sealPrograms([program()], deriveKey('رمزي-السري', salt, MIN_VAULT_ITERATIONS));
    const opened = unlockVault({ ...real, salt, kdf: 'pbkdf2-sha256', iterations: MIN_VAULT_ITERATIONS }, 'رمزي-السري');
    expect(opened.programs).toEqual([program()]);
  });

  it('a wrong code cannot open it', () => {
    const salt = newSalt();
    const sealed = sealPrograms([program()], deriveKey('right-code', salt, LOW));
    expect(() => openPrograms(sealed, deriveKey('wrong-code', salt, LOW))).toThrow(VaultLockedError);
  });

  it('merges programs from two devices: union of check-ins, the later check-in wins on the same date', () => {
    const local = [checkIn(program(), '2026-10-28', 'held', undefined, '2026-10-28T20:00:00.000Z')];
    const remote = [checkIn(program(), '2026-10-27', 'fell_repented', undefined, '2026-10-28T21:00:00.000Z')];
    const merged = mergePrograms(local, remote);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.checkIns.map((c) => [c.date, c.value])).toEqual([
      ['2026-10-26', 'held'],
      ['2026-10-27', 'fell_repented'],
      ['2026-10-28', 'held'],
    ]);
  });
});

describe('randomness (Hermes has no Web Crypto: expo-crypto is installed as getRandomValues)', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, 'crypto', original);
  });

  it('the vault refuses to run without globalThis.crypto.getRandomValues, and works once installed', () => {
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true, writable: true });
    expect(hasSecureRandom()).toBe(false);
    expect(() => newSalt()).toThrow(VaultError);
    expect(() => sealPrograms([program()], new Uint8Array(32))).toThrow(VaultError);

    const fake = jest.fn(<T extends Uint8Array>(a: T): T => {
      for (let i = 0; i < a.length; i++) a[i] = (i * 37 + 11) & 0xff;
      return a;
    });
    expect(installGetRandomValues(fake)).toBe(true);
    expect(hasSecureRandom()).toBe(true);
    expect(typeof newSalt()).toBe('string');
    expect(fake).toHaveBeenCalled();
    // An existing implementation is never replaced.
    expect(installGetRandomValues(fake)).toBe(false);
  });
});

describe('«احذف كل بيانات البرنامج»', () => {
  it('wipes the local programs, the keystore key and the server vault', async () => {
    usePracticeStore.setState({ hydrated: true });
    usePracticeStore.getState().setStore((s) => ({ ...s, programs: [program()] }));
    usePracticeStore.getState().setPrefs((p) => ({ ...p, sinReminders: true, rememberVaultKey: true }));

    await wipeSinProgramEverywhere('user-1');

    expect(usePracticeStore.getState().store.programs).toEqual([]);
    expect(usePracticeStore.getState().prefs.sinReminders).toBe(false);
    expect(usePracticeStore.getState().prefs.rememberVaultKey).toBe(false);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(VAULT_KEY_STORE, expect.anything());
    expect(deleteSinVault).toHaveBeenCalledTimes(1);
    expect(mockStorage.get('thekra.practice.v1') ?? '').not.toContain('nazar');
  });

  it('remembers an offline DELETE and does not call the server when signed out', async () => {
    (deleteSinVault as jest.Mock).mockClear();
    (deleteSinVault as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    await wipeSinProgramEverywhere('user-1');
    expect(mockStorage.get('thekra.practice.vault.v1')).toContain('user-1');
    (deleteSinVault as jest.Mock).mockClear();
    await wipeSinProgramEverywhere(null);
    expect(deleteSinVault).not.toHaveBeenCalled();
  });
});

describe('«تخفَّف» always encrypted in the account (owner, 2026-11-01)', () => {
  const labels = { promptMessage: 'p', cancelLabel: 'c' };

  it('the first program creates the vault with the code: only ciphertext is sent, the key is kept behind biometrics', async () => {
    (putSinVault as jest.Mock).mockClear();
    (SecureStore.setItemAsync as jest.Mock).mockClear();
    usePracticeStore.getState().setStore((s) => ({ ...s, programs: [] }));
    const err = await createVaultWithCode('user-1', 'عبارة طويلة للخصوصية', [program()]);
    expect(err).toBeNull();
    const body = (putSinVault as jest.Mock).mock.calls[0]![0];
    expect(body.version).toBe(0);
    expect(JSON.stringify(body)).not.toContain('nazar');
    expect(JSON.stringify(body)).not.toContain('ملاحظة');
    const [key, record, opts] = (SecureStore.setItemAsync as jest.Mock).mock.calls[0]!;
    expect(key).toBe(VAULT_KEY_STORE);
    expect(record).not.toContain('عبارة'); // the key record, never the code
    expect(opts).toMatchObject({ requireAuthentication: true });
    expect(useVaultState.getState().status).toBe('unlocked');
    expect(usePracticeStore.getState().store.programs.map((p) => p.sinSlug)).toEqual(['nazar-shashat']);
  });

  it('opening with no vault in the account says so (the first program will ask for a code)', async () => {
    await lockVault();
    (getSinVault as jest.Mock).mockResolvedValueOnce(null);
    expect(await openWithDevice('user-1', labels)).toBe('none');
  });

  it('locking at sign-out forgets the keys; the device copy goes with wipeAll, saved or not (owner round 8)', async () => {
    usePracticeStore.getState().setStore((s) => ({ ...s, programs: [program()] }));
    useVaultState.setState({ pending: true });
    await lockVault();
    expect(useVaultState.getState().status).toBe('unknown');
    await usePracticeStore.getState().wipeAll();
    expect(usePracticeStore.getState().store.programs).toHaveLength(0);
  });
});

describe('the cover after an opening attempt (round 9 ت-26)', () => {
  it('maps each result, and asks for the code when the attempt fails', async () => {
    expect(await coverAfterOpen(Promise.resolve('open'))).toBe('open');
    expect(await coverAfterOpen(Promise.resolve('offline'))).toBe('open');
    expect(await coverAfterOpen(Promise.resolve('code'))).toBe('code');
    expect(await coverAfterOpen(Promise.resolve('cancelled'))).toBe('locked');
    expect(await coverAfterOpen(Promise.reject(new Error('keystore')))).toBe('code');
  });
});
