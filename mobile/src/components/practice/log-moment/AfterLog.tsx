/**
 * Under a habit just ticked on «عاداتي › اليوم» (owner 2026-12-21, always on, no switch):
 * «ترحيب حين تعود» when the tick returns to the habit after a gap (practice-core `returnAfterGap`), else
 * «نصّ في فضل العمل» from the habit's own reviewed texts.
 */

import React, { useMemo } from 'react';
import type { LocalDate } from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { habitFor } from '@/lib/practice/reminders';
import type { HubReturn } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { FruitLine } from './FruitLine';
import { WaslLine } from './WaslLine';

export function AfterLog({ planId, today, returned }: { planId: string; today: LocalDate; returned: HubReturn | null }) {
  const locale = useUiLocale();
  const plan = usePracticeStore((s) => s.store.plans.find((p) => p.id === planId));
  const habits = usePracticeCatalog(locale).data?.habits;
  const logged = useMemo(() => new Set(Object.keys(plan?.log ?? {}).filter((d) => (plan?.log[d] ?? 0) > 0)), [plan]);
  if (!plan) return null;
  if (returned && returned.planId === planId && returned.date === today) {
    return <WaslLine planId={planId} today={today} from={returned.from} logged={logged} />;
  }
  const evidence = habitFor(plan, habits ?? [])?.evidence ?? [];
  return evidence.length > 0 ? <FruitLine evidenceIds={evidence} date={today} /> : null;
}
