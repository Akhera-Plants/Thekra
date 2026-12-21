'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { HABITS_TOUR_STEPS, type HabitsTourStep } from '@thekra/practice-core';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Button } from '@/components/shared/kit/button';
import { formatDigits } from '@/lib/format/digits';

/** Space between the target and the edge of its lit frame, in px. */
const FRAME_PAD = 8;
/** Keeps the frame's ring on screen when the target touches the window's side (the tabs row on a phone). */
const EDGE_GAP = 2;
/** Room the card needs beside its target: its height with two lines, the gap and a margin. */
const CARD_ROOM = 250;
/** What the keyboard returns to when the tour closes: the target, or its first link or button. */
const FOCUSABLE = 'a[href], button:not([disabled])';
/** Where a scrolled-to target's top lands, from the window's top (under the sticky header). */
const SCROLL_TOP_GAP = 96;

/** The lit frame around the target, padded by `FRAME_PAD` but never past the window's sides. */
function frameStyle(box: DOMRect) {
  const left = Math.max(EDGE_GAP, box.left - FRAME_PAD);
  const right = Math.min(document.documentElement.clientWidth - EDGE_GAP, box.right + FRAME_PAD);
  return { top: box.top - FRAME_PAD, left, width: right - left, height: box.height + FRAME_PAD * 2 };
}

/**
 * The first element marked `data-tour="<step>"` that is shown and small enough to sit in the window with the card
 * beside it: the first habit row of the list, not one in a closed tab or behind «ليست مطلوبة اليوم».
 */
function findTarget(step: HabitsTourStep): HTMLElement | null {
  for (const element of document.querySelectorAll<HTMLElement>(`[data-tour="${step}"]`)) {
    const box = element.getBoundingClientRect();
    const isShown = typeof element.checkVisibility === 'function' ? element.checkVisibility() : true;
    const fits = box.height + SCROLL_TOP_GAP + CARD_ROOM <= window.innerHeight;
    if (isShown && fits && box.width > 0 && box.height > 0) return element;
  }
  return null;
}

/** Scrolls only when the target, or the card under it, is out of the window. */
function revealTarget(element: HTMLElement) {
  const box = element.getBoundingClientRect();
  if (box.top >= SCROLL_TOP_GAP && box.bottom + CARD_ROOM <= window.innerHeight) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: window.scrollY + box.top - SCROLL_TOP_GAP, behavior: reduceMotion ? 'auto' : 'smooth' });
}

/** The target's box, kept current while the page scrolls or resizes and while the target itself changes size. */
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
 * The coach marks (practice-core `HABITS_TOUR_STEPS`): the page dims to about 70% except a rounded frame around the
 * step's element, and a card beside it reads «٢ من ٦», a title, one or two lines, «تخطَّ», «السابق» and «التالي»
 * («إنهاء» on the last). It is modal: focus stays in the card and the page is hidden from screen readers. Escape skips,
 * the arrow keys move between steps (the reading direction decides which is «التالي»), and a click on the dim does
 * nothing. A step whose element is not on the page is left out.
 */
export function TourSteps({ onEnd }: ITourStepsProps) {
  const t = useTranslations('habitsTour');
  const titleId = useId();
  const bodyId = useId();
  const nextRef = useRef<HTMLButtonElement>(null);
  const [steps] = useState(() => HABITS_TOUR_STEPS.filter((step) => findTarget(step) !== null));
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const target = useMemo(() => (step ? findTarget(step) : null), [step]);
  const box = useTargetBox(target);

  useEffect(() => {
    if (target) revealTarget(target);
  }, [target]);

  useEffect(() => {
    nextRef.current?.focus();
  }, [index]);
  const handleOpenFocus = useCallback((event: Event) => {
    event.preventDefault();
    nextRef.current?.focus();
  }, []);

  /** Closing leaves the keyboard on what the step showed, not on the page's start (the card has no trigger). */
  const handleEnd = useCallback(() => {
    const focusable = target?.matches(FOCUSABLE) ? target : target?.querySelector<HTMLElement>(FOCUSABLE);
    onEnd();
    requestAnimationFrame(() => focusable?.focus({ preventScroll: true }));
  }, [target, onEnd]);

  const handleNext = useCallback(() => {
    if (index >= steps.length - 1) handleEnd();
    else setIndex(index + 1);
  }, [index, steps.length, handleEnd]);
  const handleBack = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const isForward = (event.key === 'ArrowLeft') === (document.documentElement.dir === 'rtl');
      if (isForward) handleNext();
      else handleBack();
    },
    [handleNext, handleBack],
  );

  useEffect(() => {
    if (steps.length === 0) onEnd();
  }, [steps.length, onEnd]);
  if (!step || !target || !box) return null;

  const isLast = index === steps.length - 1;

  return (
    <>
      {/* Catches clicks on the dim area; the frame's shadow draws the dimming. */}
      <div aria-hidden className="fixed inset-0 z-[60]" />
      <div aria-hidden className="tour-frame pointer-events-none fixed z-[60] rounded-2xl" style={frameStyle(box)} />
      <Popover open modal>
        <PopoverAnchor virtualRef={{ current: target }} />
        <PopoverContent
          side="bottom"
          align="start"
          sideOffset={FRAME_PAD + 10}
          collisionPadding={16}
          aria-labelledby={titleId}
          aria-describedby={bodyId}
          className="z-[61] w-[min(22rem,calc(100vw-2rem))] gap-2 p-4"
          onOpenAutoFocus={handleOpenFocus}
          onEscapeKeyDown={handleEnd}
          onInteractOutside={(event) => event.preventDefault()}
          onKeyDown={handleKeyDown}
        >
          <p className="text-sm text-muted-foreground">{t('stepOf', { n: formatDigits(index + 1), total: formatDigits(steps.length) })}</p>
          <h2 id={titleId} className="text-lg font-medium">
            {t(`steps.${step}.title`)}
          </h2>
          <p id={bodyId} className="text-base leading-7">
            {t(`steps.${step}.body`)}
          </p>
          <div className="flex items-center gap-2 pt-2">
            {isLast ? null : (
              <Button variant="ghost" tone="neutral" size="sm" onClick={handleEnd}>
                {t('skip')}
              </Button>
            )}
            <div className="ms-auto flex items-center gap-2">
              {index > 0 ? (
                <Button variant="outline" size="sm" onClick={handleBack}>
                  {t('back')}
                </Button>
              ) : null}
              <Button ref={nextRef} size="sm" onClick={handleNext}>
                {isLast ? t('done') : t('next')}
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
