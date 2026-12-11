import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

interface QuoteCardSkeletonProps {
  density?: 'compact' | 'full';
  /** Kept for API parity with QuoteCard; chrome no longer uses a top accent. */
  intent?: 'sin' | 'good-deed' | 'iman-branch';
  className?: string;
}

const TEXT_LINES = ['100%', '96%', '91%', '58%'] as const;
const ACTION_ICONS = ['share', 'save', 'more'] as const;

/**
 * Placeholder in QuoteCard's own geometry (same radius, border, padding and gaps): the type and grade pills with the
 * source under them, the icon actions opposite, four lines of text (a clamped card shows four), then the two buttons.
 * The bars and the slow sweep live in feedback.css (`.card-skeleton`); the sweep is off under reduced motion.
 */
export function QuoteCardSkeleton({ density = 'full', className }: QuoteCardSkeletonProps) {
  const padding =
    density === 'compact' ? 'gap-4 px-4 py-4 md:gap-5 md:px-5 md:py-5' : 'gap-5 px-5 py-5 md:gap-6 md:px-7 md:py-7';

  return (
    <div
      className={cn(
        'card-skeleton flex flex-col rounded-[1.35rem] border border-border/80 bg-card',
        'shadow-[0_1px_2px_oklch(0.18_0.007_255_/_0.04)]',
        padding,
        className,
      )}
      aria-hidden
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <div className="flex items-center gap-2">
            <span className="card-skeleton__bar h-8 w-24 rounded-full" />
            <span className="card-skeleton__bar h-8 w-14 rounded-full" />
          </div>
          <span className="card-skeleton__bar h-7 w-44 max-w-full rounded-full" />
        </div>
        <div className="-me-2 -mt-1 flex shrink-0 items-center">
          {ACTION_ICONS.map((icon) => (
            <span key={icon} className="grid size-11 place-items-center">
              <span className="card-skeleton__bar size-5 rounded-full" />
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-6 py-3 md:gap-7">
        {TEXT_LINES.map((width) => (
          <span key={width} className="card-skeleton__bar h-3.5 rounded-full md:h-4" style={{ inlineSize: width }} />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className="card-skeleton__bar h-11 min-w-0 flex-1 rounded-2xl sm:w-32 sm:flex-none" />
        <span className="card-skeleton__bar h-11 min-w-0 flex-1 rounded-2xl sm:w-[8.5rem] sm:flex-none" />
      </div>
    </div>
  );
}

/**
 * «عرض المزيد» while the next page loads: cards shaped like the ones coming, in the list's own rhythm, with one quiet
 * status line for screen readers instead of a spinner.
 */
export function QuoteCardSkeletonList({ count = 2 }: { count?: number }) {
  const t = useTranslations('feedback');
  return (
    <div className="flex flex-col gap-8 md:gap-9">
      <span role="status" className="sr-only">
        {t('loadingMore')}
      </span>
      {Array.from({ length: count }, (_, index) => (
        <QuoteCardSkeleton key={`more-${index}`} />
      ))}
    </div>
  );
}
