import { useSyncExternalStore } from 'react';
import { useSession } from '@/features/auth/hooks/useSession';
import {
  getReadyPracticeSnapshot,
  getServerPracticeSnapshot,
  practiceAccess,
  subscribePractice,
  type PracticeAccess,
  type PracticeSnapshot,
} from '@/lib/practice/local-store';

/** The device store, or null during the server render and hydration (no device data there). */
export function usePracticeStore(): PracticeSnapshot | null {
  return useSyncExternalStore(subscribePractice, getReadyPracticeSnapshot, getServerPracticeSnapshot);
}

/**
 * Whether this visitor may see the device store (local-store `practiceAccess`): a store that belongs to no account is
 * open to a guest; one linked to an account (or holding «تخفَّف» programs) waits for the session and, with nobody signed
 * in, asks for the sign-in.
 */
export function usePracticeAccess(): PracticeAccess {
  const snapshot = usePracticeStore();
  const { user, isLoading } = useSession();
  const holdsPrograms = (snapshot?.store.programs.length ?? 0) > 0;
  return practiceAccess(snapshot?.prefs.syncedUserId, isLoading ? undefined : (user?.id ?? null), holdsPrograms);
}

/**
 * The device store for the parts of public pages that show it (read marks, «في خطتك», a moment's program): null, as
 * while it loads, unless this visitor may see it ({@link usePracticeAccess}).
 */
export function useShownPracticeStore(): PracticeSnapshot | null {
  const snapshot = usePracticeStore();
  return usePracticeAccess() === 'open' ? snapshot : null;
}
