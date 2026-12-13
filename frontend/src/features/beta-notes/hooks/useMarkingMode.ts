'use client';

import { useEffect, useState } from 'react';
import { boxOf, pickMarkable } from '@/lib/beta-notes/anchor';
import type { IAnchorBox } from '@/lib/beta-notes/types';

/**
 * While marking, a tap on the page selects the element under it instead of using it: links do not open and
 * buttons do not press. Pointer-down is held back too, because Radix menus open on it. Tapping a selected
 * element again unselects it. On a mouse, the element under the pointer is outlined before the click.
 */
export function useMarkingMode(isMarking: boolean) {
  const [selected, setSelected] = useState<Element[]>([]);
  const [hoverBox, setHoverBox] = useState<IAnchorBox | null>(null);

  useEffect(() => {
    if (!isMarking) return;

    const block = (event: Event) => {
      if (!pickMarkable(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const select = (event: MouseEvent) => {
      const element = pickMarkable(event.target);
      if (!element) return;
      event.preventDefault();
      event.stopPropagation();
      setSelected((current) =>
        current.includes(element) ? current.filter((e) => e !== element) : [...current, element],
      );
    };
    const hover = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const element = pickMarkable(event.target);
      setHoverBox(element ? boxOf(element) : null);
    };

    document.addEventListener('pointerdown', block, true);
    document.addEventListener('mousedown', block, true);
    document.addEventListener('click', select, true);
    document.addEventListener('pointermove', hover, true);
    document.documentElement.dataset.betaMarking = '';
    return () => {
      document.removeEventListener('pointerdown', block, true);
      document.removeEventListener('mousedown', block, true);
      document.removeEventListener('click', select, true);
      document.removeEventListener('pointermove', hover, true);
      delete document.documentElement.dataset.betaMarking;
      setSelected([]);
      setHoverBox(null);
    };
  }, [isMarking]);

  return { selected, hoverBox };
}
