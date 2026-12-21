'use client';

import type { ReactNode } from 'react';
import { BookMarked, ChevronDown, type LucideIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { FormattedNumber } from '@/components/shared/FormattedNumber';
import { cn } from '@/lib/utils';

interface QuoteTypeChipProps {
  /** «آية قرآنية» / «حديث نبوي» / «أثر» … */
  label: string;
  Icon: LucideIcon;
  /** An athar's chip is quiet (muted), every other type carries the brand tint. */
  muted?: boolean;
  /** With a handler the chip opens the text's sources (`QuoteSources` with this id); without one it is a plain label. */
  sourcesId?: string;
  sourcesOpen?: boolean;
  onToggleSources?: () => void;
  /** What pressing the chip shows, for screen readers (defaults to «، اعرض مصادره»). */
  toggleLabel?: string;
}

/**
 * The type chip of a text (owner round 8): on a hadith or an athar it is the button that shows where the text is found;
 * the sources are not shown until it is pressed.
 */
export function QuoteTypeChip({
  label,
  Icon,
  muted = false,
  sourcesId,
  sourcesOpen = false,
  onToggleSources,
  toggleLabel,
}: QuoteTypeChipProps) {
  const t = useTranslations('quote');
  const arabic = useLocale() === 'ar';
  const chip = cn(
    'inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-medium md:text-[14px]',
    muted ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary-text',
    arabic && 'font-arabic-ui',
  );

  if (!onToggleSources) {
    return (
      <span className={chip}>
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {label}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-expanded={sourcesOpen}
      aria-controls={sourcesId}
      onClick={onToggleSources}
      className={cn(
        chip,
        'relative cursor-pointer select-none gap-1 outline-none',
        // A 44px tap target around the 32px chip, without growing the row.
        'after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[""]',
        'motion-safe:transition-colors motion-safe:duration-200',
        muted ? 'hover:bg-muted/70' : 'hover:bg-primary/15',
        'focus-visible:ring-2 focus-visible:ring-ring/55 focus-visible:ring-offset-2 focus-visible:ring-offset-card',
      )}
    >
      <Icon className="me-0.5 size-3.5 shrink-0" aria-hidden />
      {label}
      <span className="sr-only">{toggleLabel ?? t('sourcesToggle')}</span>
      <ChevronDown
        aria-hidden
        className={cn(
          'size-3.5 shrink-0 opacity-70 motion-safe:transition-transform motion-safe:duration-300',
          sourcesOpen && 'rotate-180',
        )}
      />
    </button>
  );
}

interface QuoteSourcesProps {
  id: string;
  open: boolean;
  /** One line per book (`hadithSourceLines`). */
  lines: readonly string[];
  /** Shown above the books (an athar's note, `AtharNote`). */
  children?: ReactNode;
  className?: string;
}

/**
 * The sources a type chip opens: an ordered list, one book per line, the width of the card. It eases open (rows 0fr →
 * 1fr) and is instant under reduced motion; closed, it takes no room and is inert, so it is never focused or read.
 */
export function QuoteSources({ id, open, lines, children, className }: QuoteSourcesProps) {
  const t = useTranslations('quote');
  const arabic = useLocale() === 'ar';
  return (
    <div
      id={id}
      inert={!open}
      className={cn(
        'grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-300',
        'motion-safe:ease-[cubic-bezier(0.4,0,0.2,1)]',
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        className,
      )}
    >
      <div className="min-h-0 overflow-hidden">
        {children}
        {lines.length > 0 ? (
          <ul
            aria-label={t('sourcesTitle')}
            className={cn(
              'mt-3 divide-y divide-border/60 rounded-xl border border-border/70 bg-muted/40 px-3.5',
              'text-[13px] leading-relaxed text-foreground md:text-[14px]',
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
      </div>
    </div>
  );
}
