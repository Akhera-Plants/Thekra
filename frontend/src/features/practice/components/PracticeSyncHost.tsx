'use client';

import { useAdoptDeviceReviewDay, usePracticeSyncRunner } from '../hooks/usePracticeSync';

/** Runs the practice sync for the signed-in account on every page, and the one-time review-day move. Renders nothing. */
export function PracticeSyncHost() {
  usePracticeSyncRunner();
  useAdoptDeviceReviewDay();
  return null;
}
