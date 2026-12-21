import { useEffect, useSyncExternalStore } from 'react';
import { useLocale } from 'next-intl';
import { useSession } from '@/features/auth/hooks/useSession';
import { adoptDeviceReviewDay } from '@/lib/practice/heart-store';
import { refreshPushSubscription } from '@/lib/push/web-push';
import {
  getServerSyncStatus,
  getSyncStatus,
  setSyncAccount,
  subscribeSyncStatus,
  type SyncStatus,
} from '@/lib/practice/sync-controller';

export interface PracticeSyncState {
  status: SyncStatus;
  signedIn: boolean;
  /** The session is still being restored (do not show sign-in prompts yet). */
  sessionLoading: boolean;
}

/** Runs practice sync for the signed-in account while the app is open. Mounted once, for every page (`PracticeSyncHost`). */
export function usePracticeSyncRunner(): void {
  const { user, isAuthenticated } = useSession();
  const account = isAuthenticated && user ? user.id : null;
  useEffect(() => {
    setSyncAccount(account);
    return () => setSyncAccount(null);
  }, [account]);
}

/**
 * Moves this browser's old review day into the synced settings once the device copy is current: for a visitor as soon
 * as the session is known, for a member after a sync (so the account's newer settings are in first).
 */
export function useAdoptDeviceReviewDay(): void {
  const { isAuthenticated, isLoading } = useSession();
  const phase = useSyncExternalStore(subscribeSyncStatus, getSyncStatus, getServerSyncStatus).phase;
  const current = !isLoading && (isAuthenticated ? phase === 'synced' : true);
  useEffect(() => {
    if (current) adoptDeviceReviewDay();
  }, [current]);
}

/**
 * The sync status for a page that shows it (the status component). A signed-in visit also re-sends this browser's push
 * subscription, if it has one (once per account and language per page load). The sync itself runs from
 * `PracticeSyncHost`, so a data page that does not show the status (habits, reviews) is current too: the device copy is
 * emptied at sign-out, and the next sign-in must refill it wherever the person lands.
 */
export function usePracticeSync(): PracticeSyncState {
  const { user, isAuthenticated, isLoading } = useSession();
  const account = isAuthenticated && user ? user.id : null;
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  useEffect(() => {
    if (account) void refreshPushSubscription(account, locale);
  }, [account, locale]);
  const status = useSyncExternalStore(subscribeSyncStatus, getSyncStatus, getServerSyncStatus);
  return { status, signedIn: account !== null, sessionLoading: isLoading };
}
