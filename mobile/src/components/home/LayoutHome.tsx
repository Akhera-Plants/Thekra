/**
 * The home (docs/research/ui-alternatives/directions/t2.html): a slim bar at the top, under the app header and above
 * «تذكرة مختارة» (owner 2026-12-10): where the day stands and a small «سجّل يومك» opposite it, which opens the quick
 * log in place: today's habits alone. «الفرائض» are not on the home (owner round 10): they are in «عاداتي › فرائضي».
 * Then «تذكرة مختارة» and «في لحظات مثل هذه»; the reading lists
 * are on «الأبواب». A guest sees the same day: the app is local-first (owner 2026-12-11), its log is kept on this device.
 * A copy linked to an account is not a guest's: without a session the bar asks for the sign-in instead (SignInBar).
 * On the review day, until that week's review is saved, a quiet line under the bar invites «محاسبة الأسبوع» (beta notes
 * 2026-12; practice-core `homeReviewInvite`, home section `weekly-review`).
 * Every part is a home section's or «عاداتي»'s own component.
 */

import React, { useCallback, useState } from 'react';
import { LayoutAnimation, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp, ClipboardCheck, LogIn, Plus } from 'lucide-react-native';
import { homeReviewInvite, type LocalDate } from '@thekra/practice-core';
import { openSignIn, usePracticeAccess } from '@/lib/auth/require-sign-in';
import { usePracticeCatalog } from '@/lib/api/practice';
import { nowTime } from '@/lib/practice/format';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { WEEKLY_REVIEW_ROUTE } from '@/lib/practice/reminders';
import { useAuthStore } from '@/lib/stores/auth-store';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { HomeSection } from '@/components/home/HomeSections';
import { TodayHabits, useHomeDayHabits } from '@/components/home/TodayHabits';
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
});

const openHabits = () => router.push('/habits');
const openWeeklyReview = () => router.push(WEEKLY_REVIEW_ROUTE);
const addHabit = () => router.push('/practice/add');
const signInForDay = () => openSignIn(undefined, 'habits');

export function LayoutHome({ today }: { today: LocalDate }) {
  const access = usePracticeAccess();
  return (
    <>
      {access === 'open' ? <DayBar today={today} /> : access === 'signIn' ? <SignInBar /> : null}
      {access === 'open' ? <ReviewInvite today={today} /> : null}
      <HomeSection name="featured" />
      <HomeSection name="moments" before={<SectionDivider />} />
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

/** «محاسبة الأسبوع» on the review day only: one line and «ابدأ المحاسبة», nothing on the other days. */
function ReviewInvite({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const member = useAuthStore((s) => s.user !== null);
  const shown = usePracticeStore((s) => homeReviewInvite(s.heart, s.store, today, nowTime(), member));
  if (!shown) return null;
  return (
    <View style={styles.bar}>
      <Text variant="small" style={styles.barText} numberOfLines={3}>
        {t('homeLayout.reviewInvite.text')}
      </Text>
      <Button label={t('homeLayout.reviewInvite.start')} icon={ClipboardCheck} size="sm" variant="outline" onPress={openWeeklyReview} />
    </View>
  );
}

/**
 * The top bar: where the day's habits stand, and «سجّل يومك» opposite it, which opens them in place (owner 2026-12-21:
 * an accordion, not a sheet), ticked with the same box as «عاداتي». With no habit yet it offers «أضف عادة», and on a
 * day that lists none «افتح عاداتي»: an accordion never opens on nothing.
 */
function DayBar({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const hydrated = usePracticeStore((s) => s.hydrated);
  const day = useHomeDayHabits(today);
  const reduced = useReduceMotion();
  const [open, setOpen] = useState(false);
  const handleToggle = useCallback(() => {
    if (!reduced) LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
    setOpen((v) => !v);
  }, [reduced]);

  if (!hydrated) {
    return (
      <View style={styles.bar} accessibilityLabel={t('common.loading')}>
        <Skeleton width="45%" height={18} />
      </View>
    );
  }
  const hasRows = day.shown.length > 0;
  const line = !day.hasHabits
    ? t('homeLayout.logEmpty')
    : day.asked > 0
      ? t('homeLayout.summary.habits', { done: day.done, total: day.asked })
      : t('homeLayout.summary.restDay');
  return (
    <View>
      <View style={styles.bar}>
        <Text variant="small" tone="muted" style={styles.barText} numberOfLines={3}>
          {line}
        </Text>
        {!day.hasHabits ? (
          <Button label={t('practice.addHabit')} icon={Plus} size="sm" variant="outline" onPress={addHabit} />
        ) : hasRows ? (
          <Button label={t('homeLayout.logDay')} icon={open ? ChevronUp : ChevronDown} variant={open ? 'solid' : 'outline'} size="sm" expanded={open} onPress={handleToggle} />
        ) : (
          <Button label={t('homeLayout.openHabits')} size="sm" variant="outline" onPress={openHabits} />
        )}
      </View>
      {open && hasRows ? <DayPanel today={today} /> : null}
    </View>
  );
}

/** The opened «سجّل يومك»: today's habits, and «افتح عاداتي» under them. */
function DayPanel({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const catalog = usePracticeCatalog(useUiLocale());
  const handleRetry = useCallback(() => void catalog.refetch(), [catalog]);
  return (
    <View style={styles.panel}>
      {catalog.isError ? <ErrorState message={t('homeLayout.logError')} onRetry={handleRetry} /> : null}
      <TodayHabits today={today} />
      <Button label={t('homeLayout.openHabits')} variant="outline" arrow block onPress={openHabits} />
    </View>
  );
}
