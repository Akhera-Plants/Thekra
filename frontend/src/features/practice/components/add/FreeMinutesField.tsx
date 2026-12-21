'use client';

import { useId, useRef, type KeyboardEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Slider } from 'radix-ui';
import { adjacentFreeChoice, FREE_MINUTE_CHOICES, FREE_MINUTES_SLIDER, snapFreeMinutes } from '@thekra/practice-core';
import { formatDigits } from '@/lib/format/digits';
import { cn } from '@/lib/utils';
import { useMinutesText } from '../../hooks/useMinutesText';

const { min, max, step } = FREE_MINUTES_SLIDER;
/** Where the thumb rests while nothing is chosen yet. */
const RESTING_MINUTES = 120;

interface FreeMinutesFieldProps {
  label: string;
  value: number | null;
  onChange: (minutes: number) => void;
}

/**
 * «كم دقيقة فراغ في يومك؟» as a slider (owner notes on #56), in «أضف» and in the settings. Dragging is pulled to the
 * practice-core `FREE_MINUTE_CHOICES` points and may stop between them; the arrows move one step, PageUp/PageDown jump
 * to the next point, and a tap on a point's number takes it. The chosen minutes read large beside the label.
 */
export function FreeMinutesField({ label, value, onChange }: FreeMinutesFieldProps) {
  const t = useTranslations('practice.setup');
  const minutes = useMinutesText();
  const dir = useLocale() === 'en' ? 'ltr' : 'rtl';
  const labelId = useId();
  const dragging = useRef(false);
  const shown = value ?? RESTING_MINUTES;

  function handleValueChange([next]: number[]) {
    onChange(dragging.current ? snapFreeMinutes(next) : next);
  }

  function handleKeyDown(event: KeyboardEvent) {
    dragging.current = false;
    if (event.key !== 'PageUp' && event.key !== 'PageDown') return;
    event.preventDefault();
    onChange(adjacentFreeChoice(shown, event.key === 'PageUp' ? 1 : -1));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span id={labelId} className="text-base font-medium">
          {label}
        </span>
        <output aria-live="polite" className={cn('text-xl font-medium tabular-nums text-primary-text', value === null && 'text-base font-normal text-muted-foreground')}>
          {value === null ? t('freeMinutesDrag') : minutes(value)}
        </output>
      </div>
      <Slider.Root
        dir={dir}
        min={min}
        max={max}
        step={step}
        value={[shown]}
        onValueChange={handleValueChange}
        onValueCommit={() => (dragging.current = false)}
        onPointerDown={() => (dragging.current = true)}
        onKeyDown={handleKeyDown}
        className="relative flex h-11 w-full touch-none select-none items-center"
      >
        <Slider.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-muted">
          <Slider.Range className={cn('absolute h-full bg-primary', value === null && 'bg-muted-foreground/40')} />
        </Slider.Track>
        <Slider.Thumb
          aria-labelledby={labelId}
          aria-valuetext={value === null ? t('freeMinutesDrag') : minutes(value)}
          className="block size-6 rounded-full border-2 border-primary bg-background shadow-sm transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
        />
      </Slider.Root>
      {/* Each point under its place on the track; the inset is the thumb's half width, where its centre stops. */}
      <div aria-hidden className="relative mx-3 h-6">
        {FREE_MINUTE_CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            tabIndex={-1}
            onClick={() => onChange(choice)}
            style={{ insetInlineStart: `${((choice - min) / (max - min)) * 100}%` }}
            className={cn(
              'absolute top-0 -translate-x-1/2 rounded px-1 text-sm tabular-nums text-muted-foreground hover:text-foreground rtl:translate-x-1/2',
              choice === value && 'font-medium text-primary-text',
            )}
          >
            {formatDigits(choice)}
          </button>
        ))}
      </div>
    </div>
  );
}
