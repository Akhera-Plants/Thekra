'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { dayMessage, type HeartData, type PlanDayOptions, type Store } from '@thekra/practice-core';
import { limitOptions } from '@/lib/practice/limits';
import type { PracticeHabit } from '@/lib/types/practice';

interface DayMessageCardProps {
  store: Store;
  heart: HeartData;
  today: string;
  habits: ReadonlyMap<string, PracticeHabit>;
  planDays: PlanDayOptions;
}

/**
 * One of the member's own messages on «الكل» (beta notes 2026-12), under the day's line: on a hard day one chosen for
 * «اليوم الصعب», else after a missed day one chosen for «التعثّر» (practice-core `dayMessage`). Quiet and private: the
 * text only, never the habit, never a notification. Nothing when no message was chosen for that moment.
 */
export function DayMessageCard({ store, heart, today, habits, planDays }: DayMessageCardProps) {
  const t = useTranslations('practice.selfMessages');
  const shown = useMemo(
    () => dayMessage(heart, store, today, { ...planDays, isPeriodicAct: limitOptions(habits).isPeriodicAct }),
    [heart, store, today, habits, planDays],
  );
  if (!shown) return null;
  return (
    <section aria-labelledby="day-message" className="flex flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3">
      <h2 id="day-message" className="text-sm text-muted-foreground">
        {t(`dayCard.${shown.moment}`)}
      </h2>
      <p dir="auto" className="text-base leading-8 break-words whitespace-pre-line">
        {shown.message.text}
      </p>
    </section>
  );
}
