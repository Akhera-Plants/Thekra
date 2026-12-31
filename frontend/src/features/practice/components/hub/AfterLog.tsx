'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { addDays, rewardQuoteId, type Plan } from '@thekra/practice-core';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/shared/kit/button';
import { GradeBadge } from '@/components/shared/quote/GradeBadge';
import { VerseRecitation } from '@/components/shared/quote/RecitationButton';
import { TextSourceLine } from '@/components/shared/quote/TextSourceLine';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDigits } from '@/lib/format/digits';
import type { QuoteDto } from '@/lib/types/api';
import type { PracticeHabit } from '@/lib/types/practice';
import { cn } from '@/lib/utils';
import { usePracticeEvidence } from '../../hooks/usePracticeEvidence';
import { shortSource } from './KnowledgeCards';

/** The last tick that returned to a habit after a gap, and the last day with a log before it. */
export interface HubReturn {
  planId: string;
  date: string;
  from: string;
}

/** Longer texts open in a popover instead of filling the list. */
const INLINE_MAX_CHARS = 90;
const WEEK_DAYS = 7;

/**
 * Under a habit just ticked on «ورد اليوم» (owner 2026-12-21, always on): «ترحيب حين تعود» when the tick returns to the
 * habit after a gap (practice-core `returnAfterGap`), else «نصّ في فضل العمل» from the habit's own reviewed texts.
 */
export function AfterLog({ plan, habit, today, returned }: { plan: Plan; habit: PracticeHabit | undefined; today: string; returned: HubReturn | null }) {
  if (returned && returned.planId === plan.id && returned.date === today) {
    return <WelcomeBack plan={plan} today={today} from={returned.from} />;
  }
  const evidence = habit?.evidence ?? [];
  return evidence.length > 0 ? <DeedText evidenceIds={evidence} date={today} /> : null;
}

/**
 * «نصّ في فضل العمل»: one line «مما ورد في هذا العمل», one text a day among the habit's evidence that has a source
 * (practice-core `rewardQuoteId`). A short text shows whole with its grade and source; a long one is never cut: its
 * source and «اقرأ النصّ» open it.
 */
function DeedText({ evidenceIds, date }: { evidenceIds: readonly string[]; date: string }) {
  const t = useTranslations('practice.afterLog');
  const english = useLocale() === 'en';
  const evidence = usePracticeEvidence(evidenceIds);
  const byId = useMemo(() => new Map((evidence.data ?? []).map((q) => [q.id, q])), [evidence.data]);
  const withSource = evidenceIds.filter((id) => {
    const quote = byId.get(id);
    return quote !== undefined && shortSource(quote, english) !== '';
  });
  const id = rewardQuoteId(withSource, date);
  const quote = id ? byId.get(id) : undefined;
  if (!quote) return null;
  return (
    <div aria-live="polite" className="mt-1 flex flex-col gap-1.5 rounded-xl bg-muted p-3 motion-safe:animate-reveal-up">
      <p className="text-sm font-medium text-primary-text">{t('title')}</p>
      {quote.textAr.length <= INLINE_MAX_CHARS ? (
        <DeedQuote quote={quote} />
      ) : (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm leading-7">{t('where', { source: shortSource(quote, english) })}</p>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" tone="primary" size="sm">
                {t('read')}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              collisionPadding={16}
              className="max-h-(--radix-popover-content-available-height) w-96 max-w-[calc(100vw-2rem)] gap-3 overflow-y-auto overscroll-contain p-4"
            >
              <DeedQuote quote={quote} />
            </PopoverContent>
          </Popover>
        </div>
      )}
    </div>
  );
}

/** The text with its grade and source; the text links to its own page. */
function DeedQuote({ quote }: { quote: QuoteDto }) {
  const tQuote = useTranslations('quote');
  const grade = quote.hadith?.grade;
  return (
    <div className="flex flex-col gap-1">
      <Link href={`/quotes/${quote.id}`} lang="ar" dir="rtl" className="font-quran text-lg leading-9 text-foreground hover:text-primary-text">
        {quote.textAr}
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        {grade ? <GradeBadge grade={grade} label={tQuote(`grade.${grade.toLowerCase()}`)} /> : null}
        <TextSourceLine quote={quote} />
      </div>
      <VerseRecitation quote={quote} />
    </div>
  );
}

/**
 * «ترحيب حين تعود»: the last seven days as dots, a thin thread from the last day with a log over the absent days to
 * today, one line of welcome and a quiet link to lighten the habit. The absent days keep their plain look: no count,
 * no red, no «فاتك».
 */
function WelcomeBack({ plan, today, from }: { plan: Plan; today: string; from: string }) {
  const t = useTranslations('practice.afterLog');
  const isRtl = useLocale() !== 'en';
  const days = useMemo(() => Array.from({ length: WEEK_DAYS }, (_, i) => addDays(today, i - (WEEK_DAYS - 1))), [today]);
  const fromIndex = Math.max(0, days.indexOf(from));
  // Day centres on a 700-wide box (100 per day), mirrored in Arabic where the week runs from the right.
  const x = (i: number) => (isRtl ? 700 - (i + 0.5) * 100 : (i + 0.5) * 100);
  const thread = `M${x(fromIndex)} 26 C${x(fromIndex)} 4 ${x(WEEK_DAYS - 1)} 4 ${x(WEEK_DAYS - 1)} 26`;
  return (
    <div aria-live="polite" className="mt-1 flex flex-col gap-1 motion-safe:animate-reveal-up">
      <div role="img" aria-label={t('days')} className="relative">
        <svg aria-hidden viewBox="0 0 700 30" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[30px] w-full text-primary-text">
          <path d={thread} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <ol className="flex pt-5">
          {days.map((day) => {
            const isLogged = day === today || (plan.log[day] ?? 0) > 0;
            return (
              <li key={day} className="flex flex-1 flex-col items-center gap-1">
                <span className={cn('size-3 rounded-full border-[1.5px]', isLogged ? 'border-primary-text bg-primary-text' : 'border-border bg-background')} />
                <span className="text-xs tabular-nums text-muted-foreground">{formatDigits(Number(day.slice(8, 10)))}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="text-base leading-8 font-medium text-primary-text">{t('welcome')}</p>
      <Link href={`/practice/habits/${plan.id}`} className="outline-button button-wrap self-start px-3 text-sm">
        {t('lighten')}
      </Link>
    </div>
  );
}
