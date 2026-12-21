'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { isQuoteId, markRead, readSet, setRead } from '@thekra/practice-core';
import { useShownPracticeStore } from '@/features/practice/hooks/usePracticeStore';
import { updateStore } from '@/lib/practice/local-store';

const noSubscribe = () => () => {};

export interface ReadMarks {
  /**
   * Marks are shown once the device store is read. Local-first (owner 2026-12-11, as in the app): a guest keeps them in
   * this browser; a member's sync with the account (practice-core `reads.ts`), and a first sign-in adopts a guest's.
   * Marks linked to an account are not shown or changed without its sign-in (`useShownPracticeStore`).
   */
  enabled: boolean;
  /** The lower-case ids of the texts marked read (empty until `enabled`). */
  ids: ReadonlySet<string>;
  isRead: (quoteId: string) => boolean;
  setRead: (quoteId: string, read: boolean) => void;
}

/**
 * «مقروء» / «غير مقروء» (owner chat, round 6 §8): the read marks on texts, kept in the device store and, for a member,
 * synced with the account (practice-core `reads.ts`, last writer wins). Only Quote ids, never a text or a topic.
 */
export function useReadMarks(): ReadMarks {
  const snapshot = useShownPracticeStore();
  // Same as the server render until mounted.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const enabled = mounted && snapshot !== null;
  const read = useMemo(() => (snapshot ? readSet(snapshot.store) : new Set<string>()), [snapshot]);
  return {
    enabled,
    ids: read,
    isRead: (quoteId) => read.has(quoteId.toLowerCase()),
    setRead: (quoteId, value) => {
      if (!isQuoteId(quoteId)) return;
      updateStore((store) => setRead(store, quoteId, value));
    },
  };
}

/** The reader marks its text read when it opens (an unknown or malformed id is ignored). */
export function markReadOnOpen(quoteId: string): void {
  if (!isQuoteId(quoteId)) return;
  updateStore((store) => markRead(store, quoteId));
}
