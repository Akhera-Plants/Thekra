/**
 * «جولة عاداتي» in the app (practice-core `tour.ts`): whether it ran on this device, whether it runs now, and where each
 * step's element sits on the screen. Starting it marks it seen, so skipping or finishing never brings it back; the quiet
 * «جولة في هذه الصفحة» at the end of «الكل» replays it. The mark stays on this device, like the website's.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { HABITS_TOUR_STORAGE_KEY, type HabitsTourStep } from '@thekra/practice-core';

export interface TourRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type MeasureTarget = () => Promise<TourRect | null>;

interface TourState {
  /** Null until read from the device: the first start waits for it. */
  isSeen: boolean | null;
  isRunning: boolean;
  hydrate: () => Promise<void>;
  start: () => void;
  end: () => void;
}

export const useTourStore = create<TourState>((set) => ({
  isSeen: null,
  isRunning: false,
  hydrate: async () => {
    try {
      set({ isSeen: (await AsyncStorage.getItem(HABITS_TOUR_STORAGE_KEY)) === 'seen' });
    } catch {
      set({ isSeen: true }); // unreadable storage: never start it on every launch
    }
  },
  start: () => {
    set({ isSeen: true, isRunning: true });
    void AsyncStorage.setItem(HABITS_TOUR_STORAGE_KEY, 'seen').catch(() => undefined);
  },
  end: () => set({ isRunning: false }),
}));

/** The marked elements, by step. Kept outside the store, since an element moving must not re-render anything. */
const targets = new Map<HabitsTourStep, Set<MeasureTarget>>();

export function registerTourTarget(step: HabitsTourStep, measure: MeasureTarget): () => void {
  const set = targets.get(step) ?? new Set<MeasureTarget>();
  set.add(measure);
  targets.set(step, set);
  return () => {
    set.delete(measure);
  };
}

/** Where the step's element is in the window now (it may be scrolled out of it), or null when none is drawn. */
export async function measureTourTarget(step: HabitsTourStep): Promise<TourRect | null> {
  for (const measure of targets.get(step) ?? []) {
    const rect = await measure();
    if (rect && rect.width > 0 && rect.height > 0) return rect;
  }
  return null;
}
