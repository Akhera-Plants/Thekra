'use client';

import { useHabitMethodHost } from '../hooks/useHabitMethodHost';
import { useAdoptDeviceReviewDay, usePracticeSyncRunner } from '../hooks/usePracticeSync';

/**
 * Runs the practice sync for the signed-in account on every page, the one-time review-day move, and «منهجية الزلّات»
 * (the server's numbers, and an existing daily habit taking the method). Renders nothing.
 */
export function PracticeSyncHost() {
  usePracticeSyncRunner();
  useAdoptDeviceReviewDay();
  useHabitMethodHost();
  return null;
}
