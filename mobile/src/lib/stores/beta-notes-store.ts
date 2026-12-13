/**
 * Whether this install shows the «ملاحظة» button, and the key that owns its notes on the server. Test builds turn it
 * on with EXPO_PUBLIC_BETA_NOTES=1 (the test APK workflow); «وضع الملاحظات» in «حسابي» and
 * `thekra://?beta-notes=on` / `=off` switch it in any build.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { newId } from '@/lib/crypto/install';

const ENABLED_KEY = 'thekra.betaNotes.enabled';
const DEVICE_KEY = 'thekra.betaNotes.device';
const IS_TEST_BUILD = process.env['EXPO_PUBLIC_BETA_NOTES'] === '1';

interface BetaNotesState {
  isEnabled: boolean;
  deviceKey: string | null;
  hydrate: () => Promise<void>;
  setEnabled: (enabled: boolean) => Promise<void>;
}

export const useBetaNotesStore = create<BetaNotesState>((set) => ({
  isEnabled: false,
  deviceKey: null,
  hydrate: async () => {
    try {
      const [saved, storedKey] = await Promise.all([AsyncStorage.getItem(ENABLED_KEY), AsyncStorage.getItem(DEVICE_KEY)]);
      const deviceKey = storedKey ?? newId();
      if (!storedKey) await AsyncStorage.setItem(DEVICE_KEY, deviceKey);
      set({ isEnabled: saved === null ? IS_TEST_BUILD : saved === '1', deviceKey });
    } catch {
      set({ isEnabled: false });
    }
  },
  setEnabled: async (enabled) => {
    set({ isEnabled: enabled });
    await AsyncStorage.setItem(ENABLED_KEY, enabled ? '1' : '0').catch(() => undefined);
  },
}));
