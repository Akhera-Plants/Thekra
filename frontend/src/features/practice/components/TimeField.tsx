'use client';

import { useState, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { isValidTime } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { fromClock12, toClock12 } from '@/lib/practice/format';
import { cn } from '@/lib/utils';

const EMPTY_TIME = '--:--';
/** Where the picker starts while no time is set: the habits' default reminder. */
const START_TIME = '10:00';
const MINUTE_STEP = 5;
/** PageUp / PageDown: three hours, or a quarter of an hour. */
const BIG_STEP = 3;

const pad = (n: number) => String(n).padStart(2, '0');
const wrap = (n: number, size: number) => ((n % size) + size) % size;

interface SpinColumnProps {
  label: string;
  /** What is shown and read («10», «05»). */
  text: string;
  value: number;
  min: number;
  max: number;
  increaseLabel: string;
  decreaseLabel: string;
  onStep: (steps: number) => void;
}

/**
 * One wheel of the clock as a spin button: the arrows above and below it and the keyboard's up / down turn it one step,
 * PageUp / PageDown three, and it wraps round as a clock does.
 */
function SpinColumn({ label, text, value, min, max, increaseLabel, decreaseLabel, onStep }: SpinColumnProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = { ArrowUp: 1, ArrowDown: -1, PageUp: BIG_STEP, PageDown: -BIG_STEP };
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    onStep(step);
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <Button variant="outline" size="sm" iconOnly icon={<ChevronUp />} aria-label={increaseLabel} onClick={() => onStep(1)} />
      <div
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={text}
        onKeyDown={handleKeyDown}
        className="flex h-12 w-14 items-center justify-center rounded-lg text-2xl font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {text}
      </div>
      <Button variant="outline" size="sm" iconOnly icon={<ChevronDown />} aria-label={decreaseLabel} onClick={() => onStep(-1)} />
    </div>
  );
}

interface TimePickerProps {
  value: string;
  onChange: (time: string) => void;
  /** «تم»: the time is chosen, so a popover around the picker may close. */
  onDone?: () => void;
}

/**
 * A time as a 12-hour clock (owner notes on #56, in place of the hour and minute grids that read like a calendar): the
 * hour from 1 to 12 and the minutes by 5, each turned like a wheel, then «ص» or «م». Western digits, hour before minute
 * from left to right in both languages, as a clock reads. The stored value stays a 24-hour «HH:MM»; a stored minute off
 * the step of 5 is kept until the minutes are turned.
 */
export function TimePicker({ value, onChange, onDone }: TimePickerProps) {
  const t = useTranslations('practice.timeField');
  const { hour, minute, pm } = toClock12(isValidTime(value) ? value : START_TIME);

  function stepHour(steps: number) {
    onChange(fromClock12(wrap(hour - 1 + steps, 12) + 1, minute, pm));
  }

  function stepMinute(steps: number) {
    const onStep = steps > 0 ? Math.floor(minute / MINUTE_STEP) : Math.ceil(minute / MINUTE_STEP);
    onChange(fromClock12(hour, wrap((onStep + steps) * MINUTE_STEP, 60), pm));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div dir="ltr" className="flex items-center gap-1">
          <SpinColumn
            label={t('hour')}
            text={String(hour)}
            value={hour}
            min={1}
            max={12}
            increaseLabel={t('hourUp')}
            decreaseLabel={t('hourDown')}
            onStep={stepHour}
          />
          <span aria-hidden className="pb-0.5 text-2xl font-medium">
            :
          </span>
          <SpinColumn
            label={t('minute')}
            text={pad(minute)}
            value={minute}
            min={0}
            max={59}
            increaseLabel={t('minuteUp')}
            decreaseLabel={t('minuteDown')}
            onStep={stepMinute}
          />
        </div>
        <div role="group" aria-label={t('period')} className="flex flex-col gap-1">
          {[false, true].map((after) => (
            <Button
              key={String(after)}
              variant={after === pm ? 'solid' : 'outline'}
              size="sm"
              aria-pressed={after === pm}
              onClick={() => onChange(fromClock12(hour, minute, after))}
            >
              {after ? t('pm') : t('am')}
            </Button>
          ))}
        </div>
      </div>
      {onDone ? (
        <Button size="sm" onClick={onDone}>
          {t('done')}
        </Button>
      ) : null}
    </div>
  );
}

/** «10:00 ص» / "10:00 AM": a stored time as the picker shows it. */
function useClockText(): (time: string) => string {
  const t = useTranslations('practice.timeField');
  return (time) => {
    const { hour, minute, pm } = toClock12(time);
    return `${hour}:${pad(minute)} ${pm ? t('pm') : t('am')}`;
  };
}

interface TimeFieldProps {
  /** The trigger's id (a `<label htmlFor>` may point at it). */
  id: string;
  /** What the time is for («وقت التذكير»): names the button (with the time) and the panel. */
  label: string;
  value: string;
  onChange: (time: string) => void;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}

/** The time as one field-shaped button; a tap opens {@link TimePicker} under it. */
export function TimeField({ id, label, value, onChange, invalid, describedBy, className }: TimeFieldProps) {
  const [open, setOpen] = useState(false);
  const clockText = useClockText();
  const valid = isValidTime(value);
  const shown = valid ? clockText(value) : EMPTY_TIME;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label={`${label}: ${shown}`}
          data-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(
            'inline-flex h-11 w-36 items-center justify-between gap-2 rounded-lg border border-control-border bg-transparent pe-2 ps-2.5 text-sm tabular-nums dark:bg-input/30',
            'transition-colors outline-none hover:bg-muted focus-visible:border-primary',
            'data-invalid:border-destructive aria-expanded:border-primary',
            className,
          )}
        >
          <bdi className={valid ? undefined : 'text-muted-foreground'}>{shown}</bdi>
          <Clock aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={label} className="w-auto p-3">
        <TimePicker value={value} onChange={onChange} onDone={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}
