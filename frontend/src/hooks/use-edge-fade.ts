'use client';

import { useEffect, type RefObject } from 'react';
import { hiddenEnds } from '@/lib/utils';

/** How far a hidden end fades out (`.edge-fade` in site-public.css reads it). */
const FADE = '2.5rem';

/**
 * A row that scrolls sideways fades out at the end that hides more, so a phone shows there is more to scroll to
 * (round 9, و20 and ر8). Pair it with the `edge-fade` class on the same element.
 */
export function useEdgeFade(ref: RefObject<HTMLElement | null>, enabled = true): void {
  useEffect(() => {
    const row = ref.current;
    if (!row || !enabled) return;
    const mark = () => {
      const ends = hiddenEnds(row);
      row.style.setProperty('--fade-start', ends.start ? FADE : '0px');
      row.style.setProperty('--fade-end', ends.end ? FADE : '0px');
    };
    mark();
    row.addEventListener('scroll', mark, { passive: true });
    const observer = new ResizeObserver(mark);
    observer.observe(row);
    return () => {
      row.removeEventListener('scroll', mark);
      observer.disconnect();
    };
  }, [ref, enabled]);
}
