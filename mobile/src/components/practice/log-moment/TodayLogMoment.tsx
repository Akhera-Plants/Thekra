/**
 * The «حين تسجّل عملًا» trial on «عاداتي › اليوم», each part shown only while its idea is on (log-moment-store):
 * - `LogMomentHead`: «دائرة تكتمل مع يومك» for today's habits and «قمر يكبر مع الشهر» (practice-core `completeDaysInHijriMonth`);
 * - `AfterLog`: under a habit just ticked, «ترحيب حين تعود» after a gap, else «نصّ في فضل العمل»;
 * - `LogMomentStillness`: «هدوء عند تمام اليوم» when a tap finishes the day.
 */

import React, { useMemo } from 'react';
import { View } from 'react-native';
import { completeDaysInHijriMonth, type LocalDate } from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { safeHijri } from '@/lib/practice/calendar-grid';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { habitFor } from '@/lib/practice/reminders';
import { useDateNames, usePlanDays, type HubReturn } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { useLogMomentIdea } from '@/lib/stores/log-moment-store';
import { space, useStyles, type Theme } from '@/theme';
import { DayShamsa } from './DayShamsa';
import { FruitLine } from './FruitLine';
import { MonthMoon } from './MonthMoon';
import { StillnessOverlay } from './StillnessOverlay';
import { WaslLine } from './WaslLine';

const makeStyles = (_t: Theme) => ({
  head: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: space['2xl'], paddingVertical: space.sm },
});

/** The Hijri month's complete days and its name; null without habits or where the runtime has no Umm al-Qura calendar. */
function useMonthMoon(today: LocalDate): { completeDays: number; month: string } | null {
  const store = usePracticeStore((s) => s.store);
  const planDays = usePlanDays();
  const names = useDateNames();
  return useMemo(() => {
    const hijri = safeHijri(today, planDays.hijriOffset ?? 0);
    if (!hijri || store.plans.length === 0) return null;
    try {
      return { completeDays: completeDaysInHijriMonth(store, today, planDays), month: names.hijriMonth(hijri.month) };
    } catch {
      return null;
    }
  }, [store, today, planDays, names]);
}

export function LogMomentHead({ today, total, done }: { today: LocalDate; total: number; done: number }) {
  const styles = useStyles(makeStyles);
  const isShamsa = useLogMomentIdea('shamsa');
  const isMoon = useLogMomentIdea('moon');
  const moon = useMonthMoon(today);
  const showsShamsa = isShamsa && total > 0;
  const showsMoon = isMoon && moon !== null;
  if (!showsShamsa && !showsMoon) return null;
  return (
    <View style={styles.head}>
      {showsShamsa ? <DayShamsa total={total} done={done} /> : null}
      {showsMoon ? <MonthMoon completeDays={moon.completeDays} month={moon.month} /> : null}
    </View>
  );
}

export function AfterLog({ planId, today, returned }: { planId: string; today: LocalDate; returned: HubReturn | null }) {
  const locale = useUiLocale();
  const isFruit = useLogMomentIdea('fruit');
  const isWasl = useLogMomentIdea('wasl');
  const plan = usePracticeStore((s) => s.store.plans.find((p) => p.id === planId));
  const habits = usePracticeCatalog(locale).data?.habits;
  const logged = useMemo(() => new Set(Object.keys(plan?.log ?? {}).filter((d) => (plan?.log[d] ?? 0) > 0)), [plan]);
  if (!plan) return null;
  if (isWasl && returned && returned.planId === planId && returned.date === today) {
    return <WaslLine planId={planId} today={today} from={returned.from} logged={logged} />;
  }
  const evidence = habitFor(plan, habits ?? [])?.evidence ?? [];
  return isFruit && evidence.length > 0 ? <FruitLine evidenceIds={evidence} date={today} /> : null;
}

export function LogMomentStillness({ at, today }: { at: number | null; today: LocalDate }) {
  const isStill = useLogMomentIdea('still');
  return isStill ? <StillnessOverlay at={at} today={today} /> : null;
}
