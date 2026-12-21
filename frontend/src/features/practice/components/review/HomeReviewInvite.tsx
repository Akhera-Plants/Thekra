'use client';

import { ClipboardCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { homeReviewInvite } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { useSession } from '@/features/auth/hooks/useSession';
import { Link } from '@/i18n/navigation';
import { useHeart } from '../../hooks/useHeart';
import { useShownPracticeStore } from '../../hooks/usePracticeStore';
import { useToday } from '../../hooks/useToday';

/**
 * The home's quiet «محاسبة الأسبوع» line (beta notes 2026-12): on the review day only, until that week's review is saved,
 * for someone with habits in this browser, when the weekly review is on and the section is shown (practice-core
 * `homeReviewInvite`, home section `weekly-review`). One line and one link to the week of «محاسبة النفس»; nothing on the
 * other days, and nothing during the server render (the home stays one cached page for everyone).
 */
export function HomeReviewInvite() {
  const t = useTranslations('practice.review.invite');
  const { isAuthenticated } = useSession();
  const snapshot = useShownPracticeStore();
  const heart = useHeart();
  const clock = useToday();
  if (!snapshot || !heart || !clock) return null;
  const time = `${String(Math.floor(clock.minutes / 60)).padStart(2, '0')}:${String(clock.minutes % 60).padStart(2, '0')}`;
  if (!homeReviewInvite(heart, snapshot.store, clock.today, time, isAuthenticated)) return null;
  return (
    <section
      aria-label={t('label')}
      className="mt-4 flex flex-col gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-base leading-7">{t('text')}</p>
      <Button asChild variant="outline" size="sm" className="self-start sm:self-auto">
        <Link href={{ pathname: '/practice/review', query: { tab: 'week' } }}>
          <ClipboardCheck aria-hidden />
          {t('start')}
        </Link>
      </Button>
    </section>
  );
}
