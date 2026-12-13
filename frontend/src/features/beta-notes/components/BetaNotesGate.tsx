'use client';

import { type ComponentType, useEffect, useState } from 'react';
import { BETA_NOTES_QUERY_PARAM } from '@/lib/beta-notes/constants';
import { setBetaNotesEnabled } from '@/lib/beta-notes/store';
import { useBetaNotesEnabled } from '../hooks/useBetaNotesEnabled';

/**
 * The switch «وضع الملاحظات» in the site menu turns the notes on in that browser; `?beta-notes=on|off` in a link
 * does the same.
 * The layer's code is imported only once the notes are on, so other visitors never download it.
 */
export function BetaNotesGate() {
  const isEnabled = useBetaNotesEnabled();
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
