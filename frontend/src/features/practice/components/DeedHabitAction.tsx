'use client';

import { Check, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/shared/kit/button';
import { SICK_VISIT_SUGGESTION } from '@/lib/practice/periodic-suggestions';
import type { PracticeHabit } from '@/lib/types/practice';
import { useShownPracticeStore } from '../hooks/usePracticeStore';

/**
 * The action on a good-deed page's title line, opposite its name (owner round 6, C-12): «أضف إلى خطتك» opens the add
 * flow on «عاداتي» with this deed's catalog habit already chosen (`/practice?add=1&habit=<key>`; «ابدأ صغيرًا» now
 * lives in that flow, not here); «مُضاف إلى خطتك» (outlined) when it is already a habit on this device, opening its
 * habit page; a people list (صلة الرحم…) opens «الأعمال الدورية». Visiting the sick left the people lists (owner
 * 2026-12-10): «المرضى» opens the periodic form on «عيادة المريض» instead. Hidden when no catalog habit maps to the deed.
 */
export function DeedHabitAction({ habits }: { habits: readonly PracticeHabit[] | undefined }) {
  const t = useTranslations('topic');
  const snapshot = useShownPracticeStore();
  const habit = habits?.find((h) => !h.people && h.kind !== 'periodic') ?? habits?.[0];
  if (!habit) return null;
  const plan = snapshot?.store.plans.find((p) => (p.habitKey ?? p.id) === habit.key);
  if (plan) {
    return (
      <Button asChild variant="outline" tone="primary" size="md">
        <Link href={`/practice/habits/${plan.id}`}>
          <Check aria-hidden />
          {t('habitAdded')}
        </Link>
      </Button>
    );
  }
  return (
    <Button asChild variant="solid" tone="primary" size="md">
      <Link href={addHref(habit)}>
        <Plus aria-hidden />
        {t('makeHabit')}
      </Link>
    </Button>
  );
}

function addHref(habit: PracticeHabit) {
  if (habit.people === 'sick') return { pathname: '/practice/periodic', query: { suggestion: SICK_VISIT_SUGGESTION } };
  if (habit.people) return { pathname: '/practice/periodic', hash: `circle-${habit.people}` };
  return { pathname: '/practice', query: { add: '1', habit: habit.key } };
}
