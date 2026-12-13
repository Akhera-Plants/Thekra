'use client';

import { useEffect, useState } from 'react';
import { boxOf, resolveAnchor } from '@/lib/beta-notes/anchor';
import type { IAnchorBox, IBetaNoteAnchor } from '@/lib/beta-notes/types';

/**
 * Boxes of the marked elements in document coordinates. They follow scrolling for free; layout changes
 * (resize, content loading) re-measure once per frame. An anchor that is not on the page gets no box.
 */
export function useAnchorBoxes(anchors: IBetaNoteAnchor[]): (IAnchorBox | null)[] {
  const [boxes, setBoxes] = useState<(IAnchorBox | null)[]>([]);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setBoxes(anchors.map((anchor) => {
          const element = resolveAnchor(anchor);
          return element ? boxOf(element) : null;
        }));
      });
    };

    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(document.body);
    const main = document.getElementById('main-content');
    const mutationObserver = new MutationObserver(measure);
    if (main) mutationObserver.observe(main, { childList: true, subtree: true });
    window.addEventListener('resize', measure);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [anchors]);

  return boxes;
}
