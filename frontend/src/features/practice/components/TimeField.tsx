'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { Clock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { isValidTime } from '@thekra/practice-core';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
const STEP_MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));
/** Six a row: the hours in four rows (a quarter of the day each), the minutes in two. */
const COLUMNS = 6;
const EMPTY_TIME = '--:--';

interface ChoiceGridProps {
  legend: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
}

/**
 * One radio group laid out as a grid of 6: a single tab stop (the chosen cell, else the first), the arrow keys move and
 * choose (left / right by one, up / down by a row), as a radio group does.
 */
function ChoiceGrid({ legend, options, value, onChange }: ChoiceGridProps) {
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const focusable = Math.max(0, options.indexOf(value));

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = Math.min(options.length - 1, Math.max(0, index + move));
    onChange(options[next]!);
    cells.current[next]?.focus();
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">{legend}</span>
      <div role="radiogroup" aria-label={legend} className="grid grid-cols-6 gap-1">
        {options.map((option, index) => {
          const on = option === value;
          return (
            <button
              key={option}
              ref={(cell) => {
                cells.current[index] = cell;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={index === focusable ? 0 : -1}
              onClick={() => onChange(option)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                'flex h-9 items-center justify-center rounded-md text-sm tabular-nums transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                on ? 'bg-primary font-medium text-primary-foreground' : 'hover:bg-muted',
              )}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface TimeGridProps {
  value: string;
  onChange: (time: string) => void;
  /** Called once a minute is chosen: the time is whole, so a popover around the grid may close. */
  onDone?: () => void;
}

/**
 * A 24-hour time as two grids, hours then minutes (owner round 8, W9: in place of the two dropdowns, whose arrows did
 * not match). Western digits and hour-first left to right in both languages, as a clock reads; the browser's own
 * `<input type="time">` follows the browser's language and showed «PM» on Arabic pages. Minutes step by 5; a stored time
 * off that step is kept as an extra choice.
 */
export function TimeGrid({ value, onChange, onDone }: TimeGridProps) {
  const t = useTranslations('practice.timeField');
  const valid = isValidTime(value);
  const [hour, minute] = valid ? value.split(':') : ['', ''];
  const minutes = minute && !STEP_MINUTES.includes(minute) ? [...STEP_MINUTES, minute].sort() : STEP_MINUTES;
  return (
    <div dir="ltr" className="flex w-64 flex-col gap-3">
      <ChoiceGrid legend={t('hour')} options={HOURS} value={hour} onChange={(h) => onChange(`${h}:${minute || '00'}`)} />
      <ChoiceGrid
        legend={t('minute')}
        options={minutes}
        value={minute}
        onChange={(m) => {
          onChange(`${hour || '00'}:${m}`);
          onDone?.();
        }}
      />
    </div>
  );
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

/** The time as one field-shaped button; a tap opens {@link TimeGrid} under it. */
export function TimeField({ id, label, value, onChange, invalid, describedBy, className }: TimeFieldProps) {
  const [open, setOpen] = useState(false);
  const valid = isValidTime(value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label={`${label}: ${valid ? value : EMPTY_TIME}`}
          data-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(
            'inline-flex h-11 w-32 items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-base tabular-nums',
            'transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            'data-invalid:border-destructive aria-expanded:border-primary',
            className,
          )}
        >
          <span dir="ltr" className={valid ? undefined : 'text-muted-foreground'}>
            {valid ? value : EMPTY_TIME}
          </span>
          <Clock aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={label} className="w-auto p-3">
        <TimeGrid value={value} onChange={onChange} onDone={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}
