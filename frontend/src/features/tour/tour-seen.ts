'use client';

import { useSyncExternalStore } from 'react';
import { HABITS_TOUR_STORAGE_KEY } from '@thekra/practice-core';

/** «جولة عاداتي» ran on this browser: starting it marks it, so skipping or finishing never brings it back. */
const listeners = new Set<() => void>();

function readSeen(): boolean {
  try {
    return window.localStorage.getItem(HABITS_TOUR_STORAGE_KEY) === 'seen';
  } catch {
    // Storage blocked: never start it on every visit.
    return true;
  }
}

export function markTourSeen(): void {
  try {
    window.localStorage.setItem(HABITS_TOUR_STORAGE_KEY, 'seen');
  } catch {
    // Storage blocked: readSeen() already says «seen».
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True once the tour ran here; true during the server render too, so nothing starts before hydration. */
export function useTourSeen(): boolean {
  return useSyncExternalStore(subscribe, readSeen, () => true);
}
