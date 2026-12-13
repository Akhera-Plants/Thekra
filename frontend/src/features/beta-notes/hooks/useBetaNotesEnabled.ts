import { useSyncExternalStore } from 'react';
import { isBetaNotesEnabled, subscribeBetaNotes } from '@/lib/beta-notes/store';

const isOffOnServer = () => false;

/** Whether this browser shows the notes layer; follows the switch in the menu and other tabs. */
export function useBetaNotesEnabled(): boolean {
  return useSyncExternalStore(subscribeBetaNotes, isBetaNotesEnabled, isOffOnServer);
}
