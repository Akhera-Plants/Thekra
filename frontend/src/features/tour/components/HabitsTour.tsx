'use client';

import { useCallback, useEffect, useState } from 'react';
import { Signpost } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { markTourSeen, useTourSeen } from '../tour-seen';
import { TourSteps } from './TourSteps';

/** The page redraws once its day settles (after «البداية» it mounts again): start only once it stays. */
const SETTLE_MS = 600;

/**
 * «جولة عاداتي» on «عاداتي › الكل» (practice-core `tour.ts`): it starts by itself the first time the day's page shows
 * on this browser, once the fonts have set the page's final layout and the page stayed a moment, and the quiet «جولة في
 * هذه الصفحة» at the end of the side column replays it.
 */
export function HabitsTour() {
  const t = useTranslations('habitsTour');
  const isSeen = useTourSeen();
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    if (isSeen) return;
    let isActive = true;
    let timer = 0;
    void document.fonts.ready.then(() => {
      if (!isActive) return;
      timer = window.setTimeout(() => {
        markTourSeen();
        setIsRunning(true);
      }, SETTLE_MS);
    });
    return () => {
      isActive = false;
      window.clearTimeout(timer);
    };
  }, [isSeen]);

  const handleReplay = useCallback(() => setIsRunning(true), []);
  const handleEnd = useCallback(() => setIsRunning(false), []);

  return (
    <>
      <button type="button" onClick={handleReplay} className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11 gap-2 self-start px-3 text-primary-text')}>
        <Signpost className="size-4" aria-hidden />
        {t('replay')}
      </button>
      {isRunning ? <TourSteps onEnd={handleEnd} /> : null}
    </>
  );
}
