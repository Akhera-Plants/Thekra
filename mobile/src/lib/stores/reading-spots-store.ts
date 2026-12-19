/**
 * «تابع من حيث توقفت» (Samah's notes, 2026-12; the website's `readingSpotsStore`): the last text opened in each branch /
 * good-deed list (practice-core `ReadingSpot`), on this device only (AsyncStorage `thekra.reading-spots.v1`), never
 * synced. Read once on first use; sign-out removes it with the rest of the practice data.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { clearReadingSpot, parseReadingSpots, setReadingSpot, type ReadingSpot } from '@thekra/practice-core';

export const READING_SPOTS_KEY = 'thekra.reading-spots.v1';

interface ReadingSpotsState {
  spots: ReadingSpot[];
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  remember: (list: string, quoteId: string) => void;
  forget: (list: string) => void;
  wipe: () => Promise<void>;
}

export const useReadingSpotsStore = create<ReadingSpotsState>((set, get) => {
  /** Changes wait for the stored spots, so a change made before they are read never overwrites them. */
  const change = (next: (spots: ReadingSpot[]) => ReadingSpot[]) =>
    void get()
      .hydrate()
      .then(() => {
        const spots = next(get().spots);
        set({ spots });
        AsyncStorage.setItem(READING_SPOTS_KEY, JSON.stringify(spots)).catch(() => undefined);
      });
  return {
    spots: [],
    isHydrated: false,
    hydrate: async () => {
      if (get().isHydrated) return;
      try {
        const raw = await AsyncStorage.getItem(READING_SPOTS_KEY);
        set({ spots: parseReadingSpots(raw ? JSON.parse(raw) : []), isHydrated: true });
      } catch {
        set({ isHydrated: true });
      }
    },
    remember: (list, quoteId) => change((spots) => setReadingSpot(spots, list, quoteId)),
    forget: (list) => change((spots) => clearReadingSpot(spots, list)),
    wipe: async () => {
      set({ spots: [] });
      await AsyncStorage.removeItem(READING_SPOTS_KEY).catch(() => undefined);
    },
  };
});
