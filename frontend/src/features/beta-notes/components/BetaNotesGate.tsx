'use client';

import { type ComponentType, useEffect, useState, useSyncExternalStore } from 'react';
import { BETA_NOTES_QUERY_PARAM } from '@/lib/beta-notes/constants';
import { isBetaNotesEnabled, setBetaNotesEnabled, subscribeBetaNotes } from '@/lib/beta-notes/store';

const isOffOnServer = () => false;

/**
 * `?beta-notes=on` in any link turns the notes on in that browser; `?beta-notes=off` turns them off.
 * The layer's code is imported only once the notes are on, so other visitors never download it.
 */
export function BetaNotesGate() {
  const isEnabled = useSyncExternalStore(subscribeBetaNotes, isBetaNotesEnabled, isOffOnServer);
  const [Layer, setLayer] = useState<ComponentType | null>(null);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get(BETA_NOTES_QUERY_PARAM);
    if (requested === 'on' || requested === 'off') setBetaNotesEnabled(requested === 'on');
  }, []);

  useEffect(() => {
    if (!isEnabled) return;
    let isActive = true;
    import('./BetaNotesLayer').then((module) => {
      if (isActive) setLayer(() => module.BetaNotesLayer);
    });
    return () => {
      isActive = false;
    };
  }, [isEnabled]);

  return isEnabled && Layer ? <Layer /> : null;
}
