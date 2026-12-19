'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { WEB_TOUR_STEPS, type WebTourStep } from '@thekra/practice-core';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Button } from '@/components/shared/kit/button';
import { useSession } from '@/features/auth/hooks/useSession';
import { formatDigits } from '@/lib/format/digits';

/** Space between the target and the edge of its lit frame, in px. */
const FRAME_PAD = 8;

/** Keeps the frame's ring on screen: a target at the window's edge (the phone menu button) gets a narrower margin there. */
const EDGE_GAP = 2;

/** The lit frame around the target, padded by `FRAME_PAD` but never past the window's sides. */
function frameStyle(box: DOMRect) {
  const left = Math.max(EDGE_GAP, box.left - FRAME_PAD);
  const right = Math.min(document.documentElement.clientWidth - EDGE_GAP, box.right + FRAME_PAD);
  const top = Math.max(EDGE_GAP, box.top - FRAME_PAD);
  return { top, left, width: right - left, height: box.bottom + FRAME_PAD - top };
}

interface ITourTarget {
  element: HTMLElement;
  /** The phone header has no «عاداتي» link: the step points at «القائمة» and says so. */
  isMenu: boolean;
}

/** Room the dialog needs under its target: its height (272px with the doors' four lines), the 18px gap and a margin. */
const DIALOG_ROOM = 310;
/** What the keyboard returns to when the tour closes: the target, its first link or button, or its container's (the doors' title). */
const FOCUSABLE = 'a[href], button:not([disabled])';
/** Where a scrolled-to target's top lands, from the window's top. */
const SCROLL_TOP_GAP = 16;

/**
 * The first visible element marked `data-tour="<step>"`, in document order, that fits in the window with the dialog
 * under it: the header marks both «عاداتي» and the phone menu button, the home marks the doors and their title.
 */
function findTarget(step: WebTourStep): ITourTarget | null {
  const marked = document.querySelectorAll<HTMLElement>(`[data-tour="${step}"]`);
  for (const element of marked) {
    const box = element.getBoundingClientRect();
    const isShown = typeof element.checkVisibility === 'function' ? element.checkVisibility() : true;
    const fits = box.height + SCROLL_TOP_GAP + DIALOG_ROOM <= window.innerHeight;
    if (isShown && fits && box.width > 0 && box.height > 0) return { element, isMenu: element.dataset.tourMenu !== undefined };
  }
  return null;
}

/** Scrolls only when the target, or the dialog under it, is out of the window: the header targets stay put. */
function revealTarget(element: HTMLElement) {
  const box = element.getBoundingClientRect();
  if (box.top >= SCROLL_TOP_GAP && box.bottom + DIALOG_ROOM <= window.innerHeight) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: window.scrollY + box.top - SCROLL_TOP_GAP, behavior: reduceMotion ? 'auto' : 'smooth' });
}

/** The target's box, kept current while the page scrolls or resizes and while the target itself changes size (the avatar arrives after the session). */
function useTargetBox(element: HTMLElement | null): DOMRect | null {
  const [box, setBox] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    if (!element) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setBox(element.getBoundingClientRect()));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [element]);
  return element ? box : null;
}

interface ITourStepsProps {
  onEnd: () => void;
}

/**
 * The spotlight steps (practice-core `WEB_TOUR_STEPS`): the page dims except a frame around the step's target, and a
 * small dialog beside it reads «الخطوة n من 3», a title, one or two lines, «السابق» / «التالي» («إنهاء» on the last) and
 * a close button. It is modal (focus stays in it, the page is hidden from screen readers), Escape or the close button
 * ends it, and a click on the dim layer does nothing. A step whose target is not on the page is left out.
 */
export function TourSteps({ onEnd }: ITourStepsProps) {
  const t = useTranslations('tour');
  const tAbout = useTranslations('about');
  const { isAuthenticated } = useSession();
  const titleId = useId();
  const bodyId = useId();
  const nextRef = useRef<HTMLButtonElement>(null);
  const [steps] = useState(() => WEB_TOUR_STEPS.filter((step) => findTarget(step) !== null));
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const target = useMemo(() => (step ? findTarget(step) : null), [step]);
  const box = useTargetBox(target?.element ?? null);

  useEffect(() => {
    if (target) revealTarget(target.element);
  }, [target]);

  useEffect(() => {
    nextRef.current?.focus();
  }, [index]);
  const handleOpenFocus = useCallback((event: Event) => {
    event.preventDefault();
    nextRef.current?.focus();
  }, []);

  /** Closing leaves the keyboard on what the step showed, not on the page's start (the dialog has no trigger). */
  const handleEnd = useCallback(() => {
    const element = target?.element;
    const focusable = element?.matches(FOCUSABLE)
      ? element
      : (element?.querySelector<HTMLElement>(FOCUSABLE) ?? element?.parentElement?.querySelector<HTMLElement>(FOCUSABLE));
    onEnd();
    requestAnimationFrame(() => focusable?.focus({ preventScroll: true }));
  }, [target, onEnd]);

  const handleNext = useCallback(() => {
    if (index >= steps.length - 1) handleEnd();
    else setIndex(index + 1);
  }, [index, steps.length, handleEnd]);
  const handleBack = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    if (steps.length === 0) onEnd();
  }, [steps.length, onEnd]);
  if (!step || !target || !box) return null;

  const isLast = index === steps.length - 1;
  const role = isAuthenticated ? 'member' : 'guest';
  const body = step === 'doors' ? tAbout('doorsLead') : t(`steps.${step}.${role}`);

  return (
    <>
      {/* Catches clicks on the dim area; the frame's shadow draws the dimming. */}
      <div aria-hidden className="fixed inset-0 z-[60]" />
      <div
        aria-hidden
        className="tour-frame pointer-events-none fixed z-[60] rounded-2xl"
        style={frameStyle(box)}
      />
      <Popover open modal>
        <PopoverAnchor virtualRef={{ current: target.element }} />
        <PopoverContent
          side="bottom"
          align="start"
          sideOffset={FRAME_PAD + 10}
          collisionPadding={16}
          aria-labelledby={titleId}
          aria-describedby={bodyId}
          className="tour-card z-[61] w-[min(22rem,calc(100vw-2rem))] gap-3 p-4"
          onOpenAutoFocus={handleOpenFocus}
          onEscapeKeyDown={handleEnd}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <div className="flex items-center gap-2">
            <span className="flex-1 text-sm text-muted-foreground">
              {t('stepOf', { n: formatDigits(index + 1), total: formatDigits(steps.length) })}
            </span>
            <Button variant="ghost" tone="neutral" size="sm" iconOnly icon={<X className="size-4" aria-hidden />} aria-label={t('close')} onClick={handleEnd} />
          </div>
          <h2 id={titleId} className="text-lg font-medium">
            {t(`steps.${step}.title`)}
          </h2>
          <p id={bodyId} className="text-base leading-7">
            {body}
            {step === 'habits' && target.isMenu ? ` ${t('steps.habits.inMenu')}` : null}
          </p>
          <div className="flex items-center gap-2 pt-1">
            {index > 0 ? (
              <Button variant="outline" size="sm" onClick={handleBack}>
                {t('back')}
              </Button>
            ) : null}
            <Button ref={nextRef} size="sm" className="ms-auto" onClick={handleNext}>
              {isLast ? t('done') : t('next')}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
