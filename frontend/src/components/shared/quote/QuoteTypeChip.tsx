'use client';

import type { ReactNode } from 'react';
import { BookMarked, ChevronDown, type LucideIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { FormattedNumber } from '@/components/shared/FormattedNumber';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface QuoteTypeChipProps {
  /** «آية قرآنية» / «حديث نبوي» / «أثر» … */
  label: string;
  Icon: LucideIcon;
  /** An athar's chip is quiet (muted), every other type carries the brand tint. */
  muted?: boolean;
  /** What pressing the chip shows, for screen readers (defaults to «، اعرض مصادره»). */
  toggleLabel?: string;
  /** What the chip opens (`QuoteSources`); without it the chip is a plain label. */
  children?: ReactNode;
}

/**
 * The type chip of a text (owner round 8): on a hadith or an athar it is the button that shows where the text is found.
 * What it opens floats over the card, under the chip (owner round 8, Q2), so the text below never moves; a press
 * outside, Escape or the chip again closes it.
 */
export function QuoteTypeChip({ label, Icon, muted = false, toggleLabel, children }: QuoteTypeChipProps) {
  const t = useTranslations('quote');
  const arabic = useLocale() === 'ar';
  const chip = cn(
    'inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8125rem] font-medium md:text-[0.875rem]',
    muted ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary-text',
    arabic && 'font-arabic-ui',
  );

  if (!children) {
    return (
      <span className={chip}>
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {label}
      </span>
    );
  }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          // One name, «حديث نبوي، اعرض مصادره», with no space before the comma (round 9, ر10).
          aria-label={`${label}${toggleLabel ?? t('sourcesToggle')}`}
          className={cn(
            chip,
            'group relative cursor-pointer select-none gap-1 border outline-none',
            // Pressable, so bordered (owner: no borderless button); the plain label above has none.
            muted ? 'border-border' : 'border-primary/30',
            // A 44px tap target around the 32px chip, without growing the row.
            'after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[""]',
            'motion-safe:transition-colors motion-safe:duration-200',
            muted ? 'hover:bg-muted/70' : 'hover:bg-primary/15',
            'focus-visible:ring-2 focus-visible:ring-ring/55 focus-visible:ring-offset-2 focus-visible:ring-offset-card',
          )}
        >
          <Icon className="me-0.5 size-3.5 shrink-0" aria-hidden />
          {label}
          <ChevronDown
            aria-hidden
            className="size-3.5 shrink-0 opacity-70 motion-safe:transition-transform motion-safe:duration-300 group-data-[state=open]:rotate-180"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={16}
        aria-label={label}
        className="max-h-[min(28rem,var(--radix-popover-content-available-height))] w-[min(26rem,calc(100vw-2rem))] gap-3 overflow-y-auto overscroll-contain p-3.5"
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}

interface QuoteSourcesProps {
  /** One line per book (`hadithSourceLines`). */
  lines: readonly string[];
  /** Shown above the books (an athar's note, `AtharNote`). */
  children?: ReactNode;
}

/** What a type chip opens: an athar's note, then an ordered list of the books, one per line. */
export function QuoteSources({ lines, children }: QuoteSourcesProps) {
  const t = useTranslations('quote');
  const arabic = useLocale() === 'ar';
  return (
    <>
      {children}
      {lines.length > 0 ? (
        <ul
          aria-label={t('sourcesTitle')}
          className={cn(
            // The panel is the box: the books are rows in it, parted from an athar's note above them by a hairline.
            'divide-y divide-border/60',
            children && 'border-t border-border/60',
            'text-[0.8125rem] leading-relaxed text-foreground md:text-[0.875rem]',
            arabic && 'font-arabic-ui',
          )}
        >
          {lines.map((line) => (
            <li key={line} className="flex items-start gap-2.5 py-2.5">
              <BookMarked aria-hidden className="mt-[0.35em] size-3.5 shrink-0 text-muted-foreground" />
              <FormattedNumber value={line} className="min-w-0" />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
