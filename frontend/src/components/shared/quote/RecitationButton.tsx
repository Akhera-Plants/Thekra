'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Check, Loader2, Pause, Play } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { RECITERS, reciterOf, setReciter, type Reciter } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { recitationUrl } from '@/lib/quran/recitation';
import type { QuoteDto } from '@/lib/types/api';
import { QuoteType } from '@/lib/types/enums';
import { usePracticeStore } from '@/features/practice/hooks/usePracticeStore';
import { updateStore } from '@/lib/practice/local-store';
import { cn } from '@/lib/utils';

type PlayState = 'idle' | 'loading' | 'playing' | 'error';

/**
 * One native `<audio>` element for the whole page, so only one verse plays at a time: starting another verse stops
 * the first. Created on the first press (never during render or SSR), `preload="none"` until then.
 */
const player: { audio: HTMLAudioElement | null; src: string | null; state: PlayState; listeners: Set<() => void> } = {
  audio: null,
  src: null,
  state: 'idle',
  listeners: new Set(),
};

function emit(state: PlayState) {
  player.state = state;
  player.listeners.forEach((listener) => listener());
}

function audioElement(): HTMLAudioElement {
  if (player.audio) return player.audio;
  const audio = document.createElement('audio');
  audio.preload = 'none';
  audio.addEventListener('playing', () => emit('playing'));
  audio.addEventListener('waiting', () => emit('loading'));
  audio.addEventListener('pause', () => {
    if (player.state !== 'error') emit('idle');
  });
  audio.addEventListener('ended', () => emit('idle'));
  audio.addEventListener('error', () => emit('error'));
  player.audio = audio;
  return audio;
}

/** Plays `src`, or pauses it when it is the one playing; any other verse stops first. */
function toggleSource(src: string) {
  const audio = audioElement();
  if (player.src === src && (player.state === 'playing' || player.state === 'loading')) {
    audio.pause();
    emit('idle');
    return;
  }
  if (player.src !== src) {
    audio.pause();
    audio.src = src;
    player.src = src;
  }
  emit('loading');
  audio.play().catch((error: unknown) => {
    // A pause() during loading rejects play() with AbortError: not a failure.
    if (error instanceof DOMException && error.name === 'AbortError') return;
    emit('error');
  });
}

function subscribe(listener: () => void) {
  player.listeners.add(listener);
  return () => player.listeners.delete(listener);
}

/** This verse's state: another verse playing reads as idle here. */
function useVerseState(src: string | null): PlayState {
  return useSyncExternalStore(
    subscribe,
    () => (src && player.src === src ? player.state : 'idle'),
    () => 'idle',
  );
}

/** Whether the page's player holds this verse (playing, paused, failed or just finished). */
function useIsLastPlayed(src: string | null): boolean {
  return useSyncExternalStore(
    subscribe,
    () => Boolean(src) && player.src === src,
    () => false,
  );
}

/** The reciter key a verse plays in: the given one (the settings' preview), else the member's (settings, synced). */
function usePlayingReciter(chosen?: string): string | null {
  // The default reciter until the device store is read.
  const stored = usePracticeStore()?.store.settings.reciter ?? null;
  return chosen ?? stored;
}

/**
 * Play / pause the recitation of one verse (F-03 a) in the member's chosen reciter (round 6). A toggle button with a changing name («استمع إلى الآية» /
 * «أوقف التلاوة»), 44px like every icon action of the card. A failed load says so in a polite live region.
 */
export function RecitationButton({
  surah,
  ayah,
  reciter: chosen,
  label,
  className,
}: {
  surah: number;
  ayah: number;
  /** A reciter key to play instead of the member's (the settings' preview). */
  reciter?: string;
  /** The play name, when it is not «استمع إلى الآية» (the settings' preview). */
  label?: string;
  className?: string;
}) {
  const t = useTranslations('quote.recitation');
  const reciter = usePlayingReciter(chosen);
  const src = recitationUrl(surah, ayah, reciter);
  const state = useVerseState(src);
  // The failure is said once in the live region; a new press clears it (the state leaves 'error').
  const announce = state === 'error' ? t('failed') : '';

  // Leaving the page (unmount of the last card of this verse) stops its sound.
  useEffect(
    () => () => {
      if (src && player.src === src && player.audio && !player.audio.paused) player.audio.pause();
    },
    [src],
  );

  const toggle = useCallback(() => {
    if (src) toggleSource(src);
  }, [src]);

  if (!src) return null;
  const active = state === 'playing' || state === 'loading';
  const Icon = state === 'loading' ? Loader2 : active ? Pause : Play;

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        tone="neutral"
        size="sm"
        iconOnly
        icon={<Icon aria-hidden className={cn(state === 'loading' && 'animate-spin motion-reduce:animate-none')} />}
        aria-label={active ? t('pause') : (label ?? t('play'))}
        title={active ? t('pause') : (label ?? t('play'))}
        aria-pressed={active}
        className={cn('size-11 text-muted-foreground hover:text-foreground aria-pressed:text-primary-text', className)}
        onClick={toggle}
      />
      <span role="status" aria-live="polite" className="sr-only">
        {announce}
      </span>
    </>
  );
}

/** The ayah each reciter plays as a preview (al-Fatiha 1:2). */
const PREVIEW = { surah: 1, ayah: 2 } as const;

/**
 * The reciters as a radio list, each with a one-ayah preview beside its name (the settings' «القارئ» and the verse
 * card's «تغيير»). Choosing saves at once (synced with the settings) and says so in a toast.
 */
export function ReciterChoices({ onChosen }: { onChosen?: (reciter: Reciter) => void }) {
  const t = useTranslations('settings.reciter');
  const english = useLocale() === 'en';
  const chosen = reciterOf(usePracticeStore()?.store.settings.reciter);
  const name = (r: Reciter) => (english ? r.en : r.ar);
  return (
    <>
      <p className="px-2 pt-1 pb-2 text-sm leading-6 text-muted-foreground">{t('hint')}</p>
      <div role="radiogroup" aria-label={t('label')} className="flex max-h-[min(26rem,calc(var(--radix-popover-content-available-height,60vh)-5rem))] flex-col overflow-y-auto overscroll-contain">
        {RECITERS.map((reciter) => {
          const on = reciter.key === chosen.key;
          return (
            <div key={reciter.key} className="flex items-center gap-1">
              <button
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  if (!on) {
                    updateStore((store) => setReciter(store, reciter.key));
                    toast.success(t('saved', { name: name(reciter) }));
                  }
                  onChosen?.(reciter);
                }}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-start text-[0.9375rem] hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-checked:font-medium aria-checked:text-primary-text"
              >
                <Check aria-hidden className={cn('size-4 shrink-0', !on && 'invisible')} />
                <span className="truncate">{name(reciter)}</span>
              </button>
              <RecitationButton surah={PREVIEW.surah} ayah={PREVIEW.ayah} reciter={reciter.key} label={t('preview', { name: name(reciter) })} />
            </div>
          );
        })}
      </div>
    </>
  );
}

/**
 * The reciter's name, quiet under the card's actions once this verse is played (beta notes, 2026-12), with «تغيير»
 * beside it: the list of reciters opens right there, and the one chosen recites this verse. It stays after a short
 * verse ends, so there is time to change; it leaves when another verse plays. Nothing before the first play.
 */
export function RecitationReciter({ surah, ayah, className }: { surah: number; ayah: number; className?: string }) {
  const t = useTranslations('quote.recitation');
  const english = useLocale() === 'en';
  const reciter = usePlayingReciter();
  const isLastPlayed = useIsLastPlayed(recitationUrl(surah, ayah, reciter));
  // A preview in the list takes the player: the line stays while the list is open.
  const [open, setOpen] = useState(false);
  const handleChosen = useCallback(
    (chosen: Reciter) => {
      setOpen(false);
      const src = recitationUrl(surah, ayah, chosen.key);
      if (src && player.src !== src) toggleSource(src);
    },
    [surah, ayah],
  );
  if (!isLastPlayed && !open) return null;
  const { ar, en } = reciterOf(reciter);
  return (
    <p className={cn('flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-muted-foreground', className)}>
      <span>{t('reciter', { name: english ? en : ar })}</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={t('changeLabel')}
            className="-my-2 inline-flex min-h-11 items-center rounded-lg border border-border px-3 font-medium text-primary-text hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            {t('change')}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" collisionPadding={16} className="w-[min(22rem,calc(100vw-2rem))] p-2">
          <ReciterChoices onChosen={handleChosen} />
        </PopoverContent>
      </Popover>
    </p>
  );
}

/**
 * A verse shown outside its card (the verse page, «ورد اليوم»'s lines, «مما ورد في هذا العمل»): its listen button and,
 * once it plays, the reciter with «تغيير» beside it (round 8, V1). Nothing for a hadith or any other text.
 */
export function VerseRecitation({ quote, className }: { quote: QuoteDto; className?: string }) {
  const surah = quote.type === QuoteType.QURAN_VERSE ? quote.quran?.surahNumber : null;
  const ayah = quote.quran?.ayahNumber;
  if (!surah || !ayah) return null;
  return (
    <div className={cn('-ms-2 flex flex-wrap items-center gap-x-1', className)}>
      <RecitationButton surah={surah} ayah={ayah} />
      <RecitationReciter surah={surah} ayah={ayah} />
    </div>
  );
}
