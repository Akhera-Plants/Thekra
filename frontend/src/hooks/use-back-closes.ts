'use client';

import { useCallback, useEffect, useRef } from 'react';

/** Waits this long for the browser to report the step back before going on without it. */
const POP_TIMEOUT_MS = 400;
const KEY = '__thekraDialog';

const isEntry = (token: string | null) => token !== null && (window.history.state as Record<string, unknown> | null)?.[KEY] === token;

/**
 * The phone's back button closes an open dialog instead of leaving the page (round 9, و37). Opening adds one history
 * entry (the same address, Next's own state kept); «رجوع» pops it and `onClose` runs. Closing from the dialog itself
 * steps back over that entry. Before an action that may navigate (delete, then `router.replace`), await `leave()`: it
 * removes the entry first, so the step back can never land after the new address and undo it.
 */
export function useBackCloses(open: boolean, onClose: () => void): { leave: () => Promise<void> } {
  const token = useRef<string | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const leave = useCallback(async () => {
    const mine = token.current;
    token.current = null;
    if (!isEntry(mine)) return;
    await new Promise<void>((resolve) => {
      const done = () => {
        window.removeEventListener('popstate', done);
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(done, POP_TIMEOUT_MS);
      window.addEventListener('popstate', done);
      window.history.back();
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const mine = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    token.current = mine;
    window.history.pushState({ ...(window.history.state as object | null), [KEY]: mine }, '');
    const handlePop = () => {
      if (token.current !== mine || isEntry(mine)) return;
      token.current = null;
      onCloseRef.current();
    };
    window.addEventListener('popstate', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
      // Closed from inside the dialog (cancel, Escape, outside press): step back over the entry it added. Checked a
      // tick later, so a re-run of this effect (React's development double run) does not step back.
      window.setTimeout(() => {
        if (token.current === mine) void leave();
      }, 0);
    };
  }, [open, leave]);

  return { leave };
}
