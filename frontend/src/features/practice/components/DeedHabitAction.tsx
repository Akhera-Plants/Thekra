'use client';

import { Check, MoonStar, Plus, Repeat } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { isOfferedHabit } from '@thekra/practice-core';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/shared/kit/button';
import { deedPeriodicOf, offeredSuggestions, type DeedPeriodic } from '@/lib/practice/periodic-suggestions';
import type { PracticeHabit } from '@/lib/types/practice';
import { useHydrated } from '@/lib/practice/screen-stores';
import { usePracticeCatalog } from '../hooks/usePracticeCatalog';
import { useShownPracticeStore } from '../hooks/usePracticeStore';
import { REVIEW_HREF } from './tabs/habits-tabs';

/** A chapter's pointer to «محاسبة المساء» (catalog `see`). */
const SEE_EVENING_REVIEW = 'evening-review';

interface DeedHabitActionProps {
  deed: string;
  /** The deed's catalog habits (`deed.schedule.habits`). */
  habits: readonly PracticeHabit[] | undefined;
}

/**
 * The actions on a good-deed page's title line, opposite its name (owner round 6, C-12; round 7): «أضف إلى خطتك» opens
 * the add flow on «عاداتي» with the deed's daily habit already chosen (`/practice?add=1&habit=<key>`), and «اجعلها عملًا
 * دوريًا» makes a periodic deed a periodic act (`deedPeriodicOf`: a people list opens its list on «الأعمال الدورية», a
 * dated act opens the add flow on it, a suggestion opens its form). Each turns into an outlined «مُضاف…» link once the
 * habit or the act is on this device. The periodic one is the main action when the deed has no daily habit. Nothing
 * when the deed has neither. A chapter of good (catalog `track: chapter`, owner 2026-12-22) is not a habit: instead of
 * «أضف إلى خطتك» it points to the habits under it (`see`), each one opening the add flow, or to «محاسبة المساء».
 */
export function DeedHabitAction({ deed, habits = [] }: DeedHabitActionProps) {
  const t = useTranslations('topic');
  const tPeriodic = useTranslations('practice.periodic');
  const snapshot = useShownPracticeStore();
  const plans = snapshot?.store.plans ?? [];
  const locale = useLocale();
  const catalog = usePracticeCatalog();
  const hydrated = useHydrated();
  const found = habits.find((h) => h.kind !== 'periodic');
  const foundPlan = found ? plans.find((p) => (p.habitKey ?? p.id) === found.key) : undefined;
  // A chapter added before it became one keeps its «مُضاف» link.
  const daily = found && (isOfferedHabit(found) || foundPlan) ? found : undefined;
  const dailyPlan = daily ? foundPlan : undefined;
  // After hydration only: the server has no catalog to name the habits with.
  const see = hydrated && found && !daily ? (found.see ?? []) : [];
  const pointed = see.flatMap((key) => catalog.data?.habits.find((h) => h.key === key) ?? []);
  const periodic = deedPeriodicOf(deed, habits);
  if (!daily && !periodic && see.length === 0) return null;
  const periodicAdded =
    periodic?.kind === 'template'
      ? !periodic.habit.people && plans.some((p) => p.habitKey === periodic.habit.key)
      : periodic?.kind === 'suggestion' && !offeredSuggestions(plans, (key) => tPeriodic(`suggestions.${key}.title`)).some((s) => s.key === periodic.key);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {see.length > 0 ? <span className="text-sm text-muted-foreground">{t(pointed.length > 0 ? 'chapterSee' : 'chapterEvening')}</span> : null}
      {pointed.map((h) => (
        <Button key={h.key} asChild variant="outline" tone="primary" size="md">
          <Link href={{ pathname: '/practice', query: { add: '1', habit: h.key } }}>
            <Plus aria-hidden />
            {locale === 'en' ? h.titleEn : h.titleAr}
          </Link>
        </Button>
      ))}
      {see.includes(SEE_EVENING_REVIEW) ? (
        <Button asChild variant="outline" tone="primary" size="md">
          <Link href={REVIEW_HREF}>
            <MoonStar aria-hidden />
            {t('eveningReview')}
          </Link>
        </Button>
      ) : null}
      {daily ? (
        dailyPlan ? (
          <Button asChild variant="outline" tone="primary" size="md">
            <Link href={`/practice/habits/${dailyPlan.id}`}>
              <Check aria-hidden />
              {t('habitAdded')}
            </Link>
          </Button>
        ) : (
          <Button asChild variant="solid" tone="primary" size="md">
            <Link href={{ pathname: '/practice', query: { add: '1', habit: daily.key } }}>
              <Plus aria-hidden />
              {t('makeHabit')}
            </Link>
          </Button>
        )
      ) : null}
      {periodic ? (
        periodicAdded ? (
          <Button asChild variant="outline" tone="primary" size="md">
            <Link href="/practice/periodic">
              <Check aria-hidden />
              {t('periodicAdded')}
            </Link>
          </Button>
        ) : (
          <Button asChild variant={daily ? 'outline' : 'solid'} tone="primary" size="md">
            <Link href={periodicHref(periodic)}>
              <Repeat aria-hidden />
              {t('makePeriodic')}
            </Link>
          </Button>
        )
      ) : null}
    </div>
  );
}

function periodicHref(periodic: DeedPeriodic) {
  if (periodic.kind === 'suggestion') return { pathname: '/practice/periodic', query: { suggestion: periodic.key } };
  if (periodic.habit.people) return { pathname: '/practice/periodic', hash: `circle-${periodic.habit.people}` };
  return { pathname: '/practice', query: { add: '1', habit: periodic.habit.key } };
}
