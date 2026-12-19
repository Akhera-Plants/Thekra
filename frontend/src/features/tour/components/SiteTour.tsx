'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { TOUR_REPLAY_PARAM, TOUR_VIDEO_URL } from '@thekra/practice-core';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { Button } from '@/components/shared/kit/button';
import { useBetaNotesEnabled } from '@/features/beta-notes/hooks/useBetaNotesEnabled';
import { cn } from '@/lib/utils';
import { markTourSeen, useTourSeen } from '../tour-seen';
import { TourSteps } from './TourSteps';

/** The invitation waits this long after the home appears, so the page is seen before anything is offered. */
const INVITE_DELAY_MS = 1200;

/**
 * «جولة في ذكرى» on the home (practice-core `tour.ts`). A first visit gets one calm card at the bottom of the window,
 * nothing dimmed: «ابدأ الجولة» or «لا، شكرًا». Either answer marks it seen in this browser, so it never comes back by
 * itself; the footer and the settings replay it through `?tour=1`. Rendered under Suspense (`useSearchParams`).
 */
export function SiteTour() {
  const isSeen = useTourSeen();
  const params = useSearchParams();
  const [isRunning, setIsRunning] = useState(false);
  const isReplay = params.get(TOUR_REPLAY_PARAM) === '1';

  /**
   * The steps measure the page, so a replay waits for the fonts (before them the doors are taller than the window).
   * The address loses `?tour=1` through the history API, which Next.js syncs without re-rendering the page under the steps.
   */
  useEffect(() => {
    if (!isReplay) return;
    markTourSeen();
    let isActive = true;
    void document.fonts.ready.then(() => {
      if (!isActive) return;
      window.history.replaceState(null, '', window.location.pathname);
      setIsRunning(true);
    });
    return () => {
      isActive = false;
    };
  }, [isReplay]);

  const handleStart = useCallback(() => {
    markTourSeen();
    setIsRunning(true);
  }, []);
  const handleEnd = useCallback(() => setIsRunning(false), []);

  if (isRunning) return <TourSteps onEnd={handleEnd} />;
  if (isSeen || isReplay) return null;
  return <TourInvite onStart={handleStart} />;
}

function TourInvite({ onStart }: { onStart: () => void }) {
  const t = useTranslations('tour.invite');
  const titleId = useId();
  const isNotesMode = useBetaNotesEnabled();
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsShown(true), INVITE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!isShown) return null;

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        'tour-invite fixed start-4 z-40 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-[0_12px_32px_-12px_var(--overlay-shadow)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2',
        // Above the testers' «ملاحظة» button (bottom end) when it shows.
        isNotesMode ? 'bottom-20' : 'bottom-4',
      )}
    >
      <h2 id={titleId} className="text-lg font-medium">
        {t('title')}
      </h2>
      <p className="text-base leading-7 text-pretty">{t('body')}</p>
      <p className="text-sm leading-6 text-muted-foreground">{t('later')}</p>
      {TOUR_VIDEO_URL ? (
        <a href={TOUR_VIDEO_URL} target="_blank" rel="noopener noreferrer" className="text-sm text-primary-text underline underline-offset-4">
          {t('video')}
        </a>
      ) : null}
      <ActionPair className="pt-1">
        <Button size="sm" onClick={onStart}>
          {t('start')}
        </Button>
        <Button variant="outline" size="sm" onClick={markTourSeen}>
          {t('dismiss')}
        </Button>
      </ActionPair>
    </section>
  );
}
