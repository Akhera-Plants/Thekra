/**
 * «جولة في ذكرى» in the app (practice-core `tour.ts`): whether it was answered on this device, whether it runs now, and
 * where each step's target sits on the screen. Any answer (start, «لا، شكرًا», closing) marks it seen; «حسابي» replays it.
 * The mark stays on this device, like the website's.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { TOUR_STORAGE_KEY, type AppTourStep } from '@thekra/practice-core';

export interface TourRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type MeasureTarget = () => Promise<TourRect | null>;

interface TourState {
  /** Null until read from the device: the invitation waits for it. */
  isSeen: boolean | null;
  isRunning: boolean;
  hydrate: () => Promise<void>;
  start: () => void;
  end: () => void;
}

async function markSeen(): Promise<void> {
  await AsyncStorage.setItem(TOUR_STORAGE_KEY, 'seen').catch(() => undefined);
}

export const useTourStore = create<TourState>((set) => ({
  isSeen: null,
  isRunning: false,
  hydrate: async () => {
    try {
      set({ isSeen: (await AsyncStorage.getItem(TOUR_STORAGE_KEY)) === 'seen' });
    } catch {
      set({ isSeen: true }); // unreadable storage: never offer it on every launch
    }
  },
  start: () => {
    set({ isSeen: true, isRunning: true });
    void markSeen();
  },
  end: () => {
    set({ isSeen: true, isRunning: false });
    void markSeen();
  },
}));

/**
 * The marked targets, by step. A step can have several (every tab screen draws its own header): the overlay takes the
 * first one that is on screen. Kept outside the store, since a target moving must not re-render anything.
 */
const targets = new Map<AppTourStep, Set<MeasureTarget>>();

export function registerTourTarget(step: AppTourStep, measure: MeasureTarget): () => void {
  const set = targets.get(step) ?? new Set<MeasureTarget>();
  set.add(measure);
  targets.set(step, set);
  return () => {
    set.delete(measure);
  };
}

/** Where the step's target is now, or null when none is on screen (a hidden tab's header reports an empty box). */
export async function measureTourTarget(step: AppTourStep, screen: { width: number; height: number }): Promise<TourRect | null> {
  for (const measure of targets.get(step) ?? []) {
    const rect = await measure();
    const isOnScreen = rect !== null && rect.width > 0 && rect.height > 0 && rect.x < screen.width && rect.y < screen.height && rect.x + rect.width > 0 && rect.y + rect.height > 0;
    if (isOnScreen) return rect;
  }
  return null;
}
