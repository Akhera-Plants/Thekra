'use client';

import { useSyncExternalStore } from 'react';
import { TOUR_STORAGE_KEY } from '@thekra/practice-core';

/** «جولة في ذكرى» was offered on this browser: any answer to the invitation marks it (practice-core `tour.ts`). */
const listeners = new Set<() => void>();

function readSeen(): boolean {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === 'seen';
  } catch {
    // Storage blocked: never offer it again and again.
    return true;
  }
}

export function markTourSeen(): void {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, 'seen');
  } catch {
    // Storage blocked: readSeen() already says «seen».
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True once the invitation was answered here; true during the server render too, so nothing shows before hydration. */
export function useTourSeen(): boolean {
  return useSyncExternalStore(subscribe, readSeen, () => true);
}
