/**
 * The home (docs/research/ui-alternatives/directions/t2.html): a slim bar at the top, under the app header and above
 * «تذكرة مختارة» (owner 2026-12-10): where the day stands and a small «سجّل يومك» opposite it, which opens the quick
 * log in place (the prayers when tracked, «ورد اليوم»). Then «تذكرة مختارة» and «في لحظات مثل هذه»; the reading lists
 * are on «الأبواب». A guest sees the same day: the app is local-first (owner 2026-12-11), its log is kept on this device.
 * A copy linked to an account is not a guest's: without a session the bar asks for the sign-in instead (SignInBar).
 * Every part is a home section's or «عاداتي»'s own component.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { LayoutAnimation, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp, LogIn, Plus } from 'lucide-react-native';
import { dayCompletion, fardEnabled, fardOn, FARD_PRAYERS, type LocalDate } from '@thekra/practice-core';
import { openSignIn, usePracticeAccess } from '@/lib/auth/require-sign-in';
import { usePracticeCatalog } from '@/lib/api/practice';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { isSilentAct } from '@/lib/practice/reminder-interval';
import { usePlanDays } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { HomeSection } from '@/components/home/HomeSections';
import { FardSection } from '@/components/practice/habits/FardSection';
import { useReduceMotion } from '@/components/practice/log-moment/use-reduce-motion';
import { space, useStyles, type Theme } from '@/theme';
import { Button, ErrorState, SectionDivider, Skeleton, Text } from '@/ui';

const makeStyles = (t: Theme) => ({
  bar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.md,
    paddingBottom: space.md,
    marginBottom: space.md,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  barText: { flex: 1 },
  panel: { gap: space.lg, paddingBottom: space.lg, marginBottom: space.md, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  skeletonRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
});

const SKELETON_ROWS = ['a', 'b', 'c'] as const;

const openHabits = () => router.push('/habits');
const addHabit = () => router.push('/practice/add');
const signInForDay = () => openSignIn(undefined, 'habits');

export function LayoutHome({ today }: { today: LocalDate }) {
  const access = usePracticeAccess();
  return (
    <>
      {access === 'open' ? <DayBar today={today} /> : access === 'signIn' ? <SignInBar /> : null}
      <HomeSection name="featured" today={today} />
      <HomeSection name="moments" today={today} before={<SectionDivider />} />
    </>
  );
}

/** The prayers (when tracked) and «ورد اليوم», in the opened «سجّل يومك». */
function DayLog({ today }: { today: LocalDate }) {
  const tracksPrayers = usePracticeStore((s) => fardEnabled(s.store));
  return (
    <>
      {tracksPrayers ? <FardSection today={today} /> : null}
      <HomeSection name="wird" today={today} />
    </>
  );
}

/** The top bar for a copy linked to an account while nobody is signed in: nothing of the day, a sign-in opposite. */
function SignInBar() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.bar}>
      <Text variant="small" tone="muted" style={styles.barText} numberOfLines={2}>
        {t('auth.prompt.habits.title')}
      </Text>
      <Button label={t('auth.signInNow')} icon={LogIn} size="sm" variant="outline" onPress={signInForDay} />
    </View>
  );
}

/**
 * The top bar: where the day stands, and «سجّل يومك» opposite it, which opens the day's log in place (owner 2026-12-21:
 * an accordion, not a sheet): the prayers when tracked, today's habits ticked with the same box as «عاداتي», and
 * «افتح عاداتي» under them.
 */
function DayBar({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const planDays = usePlanDays();
  const reduced = useReduceMotion();
  const [open, setOpen] = useState(false);
  const mutedActs = usePracticeStore((s) => s.prefs.mutedActs);
  // An act saved «بلا تذكير» is never asked for (reminder-interval.ts).
  const asked = useMemo(() => dayCompletion(store, today, planDays).asked.filter((p) => !isSilentAct(p, mutedActs)), [store, today, planDays, mutedActs]);
  const tracksPrayers = fardEnabled(store);
  const marks = fardOn(store, today);
  const parts = [
    tracksPrayers ? t('homeLayout.summary.prayers', { done: FARD_PRAYERS.filter((p) => marks[p] !== null).length, total: FARD_PRAYERS.length }) : null,
    asked.length > 0 ? t('homeLayout.summary.habits', { done: asked.filter((p) => (p.log[today] ?? 0) > 0).length, total: asked.length }) : null,
  ].filter(Boolean);
  const handleToggle = useCallback(() => {
    if (!reduced) LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
    setOpen((v) => !v);
  }, [reduced]);

  return (
    <View>
      <View style={styles.bar}>
        <Text variant="small" tone="muted" style={styles.barText} numberOfLines={2}>
          {parts.length > 0 ? parts.join(' · ') : t('homeLayout.summary.empty')}
        </Text>
        <Button label={t('homeLayout.logDay')} icon={open ? ChevronUp : ChevronDown} variant={open ? 'solid' : 'outline'} size="sm" expanded={open} onPress={handleToggle} />
      </View>
      {open ? <DayPanel today={today} /> : null}
    </View>
  );
}

/** The opened «سجّل يومك»: a skeleton while the device store loads, a short line and «أضف عادة» with nothing to log. */
function DayPanel({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const hydrated = usePracticeStore((s) => s.hydrated);
  const hasLog = usePracticeStore((s) => fardEnabled(s.store) || s.store.plans.length > 0);
  const catalog = usePracticeCatalog(useUiLocale());
  const handleRetry = useCallback(() => void catalog.refetch(), [catalog]);

  if (!hydrated) {
    return (
      <View style={styles.panel} accessibilityLabel={t('common.loading')}>
        {SKELETON_ROWS.map((key) => (
          <View key={key} style={styles.skeletonRow}>
            <Skeleton width={28} height={28} round />
            <Skeleton width="55%" height={16} />
          </View>
        ))}
      </View>
    );
  }
  if (!hasLog) {
    return (
      <View style={styles.panel}>
        <Text variant="body" tone="muted">
          {t('homeLayout.logEmpty')}
        </Text>
        <Button label={t('practice.addHabit')} icon={Plus} variant="outline" onPress={addHabit} />
      </View>
    );
  }
  return (
    <View style={styles.panel}>
      {catalog.isError ? <ErrorState message={t('homeLayout.logError')} onRetry={handleRetry} /> : null}
      <DayLog today={today} />
      <Button label={t('homeLayout.openHabits')} variant="outline" arrow block onPress={openHabits} />
    </View>
  );
}
