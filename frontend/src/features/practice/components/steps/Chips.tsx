'use client';

import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** The look of a chip, on or off (the same as «الأيام», DayChips). */
export function chipClass(on: boolean): string {
  return cn(
    'inline-flex min-h-11 items-center justify-center rounded-full border px-4 text-sm transition-colors duration-150 motion-reduce:transition-none',
    on ? 'border-primary bg-secondary font-medium text-primary-text' : 'border-border text-foreground hover:bg-muted',
  );
}

export interface ChipOption<V extends string> {
  value: V;
  label: string;
}

interface ChoiceChipsProps<V extends string> {
  legend: ReactNode;
  /** Visually hidden legend (the step's title already asks the question). */
  hideLegend?: boolean;
  options: readonly ChipOption<V>[];
  /** Nothing is chosen while `null` (a saved rule the chips cannot show). */
  value: V | null;
  onChange: (value: V) => void;
  describedBy?: string;
}

/**
 * One choice among a few, as chips: real radio buttons under the chip look, so the arrow keys move the choice and a
 * screen reader hears «n of m».
 */
export function ChoiceChips<V extends string>({ legend, hideLegend = false, options, value, onChange, describedBy }: ChoiceChipsProps<V>) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={describedBy}>
      <legend className={cn('mb-1 text-base font-medium', hideLegend && 'sr-only')}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = value === option.value;
          return (
            <label
              key={option.value}
              className={cn(chipClass(on), 'cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring')}
            >
              <input type="radio" name={name} value={option.value} checked={on} onChange={() => onChange(option.value)} className="sr-only" />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

interface ToggleChipProps {
  on: boolean;
  onToggle: () => void;
  children: ReactNode;
  label?: string;
}

/** A chip that is on or off (a prayer time, a hard-day plan): a pressed button. */
export function ToggleChip({ on, onToggle, children, label }: ToggleChipProps) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onToggle}
      className={cn(chipClass(on), 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring')}
    >
      {children}
    </button>
  );
}
