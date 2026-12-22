import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { FormattedNumber } from '@/components/shared/FormattedNumber';

/** The row of a set of chips: it scrolls sideways on a phone and wraps from `md`. */
export const FILTER_CHIP_ROW =
  '-mx-1 flex gap-2 overflow-x-auto overscroll-x-contain px-1 pb-1 [scrollbar-width:none] md:flex-wrap md:overflow-visible';

interface FilterChipProps {
  pressed: boolean;
  count?: number;
  disabled?: boolean;
  /** A switch (on/off) shows a check when on; a chip of a set does not. */
  check?: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** A bordered toggle pill: filled green when pressed, with the count of what it keeps. */
export function FilterChip({ pressed, count, disabled = false, check = false, onClick, children }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className="touch-44 inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm whitespace-nowrap transition-colors duration-150 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-45 disabled:hover:border-border aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
    >
      {check ? <Check aria-hidden className={pressed ? 'size-4' : 'size-4 opacity-30'} /> : null}
      {children}
      {count !== undefined ? (
        <span className="text-xs tabular-nums opacity-80">
          <FormattedNumber value={count} />
        </span>
      ) : null}
    </button>
  );
}
