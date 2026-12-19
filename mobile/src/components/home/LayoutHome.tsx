/**
 * The home (docs/research/ui-alternatives/directions/t2.html): a slim bar at the top, under the app header and above
 * «تذكرة مختارة» (owner 2026-12-10): where the day stands and a small «سجّل يومك» opposite it, which opens a sheet with
 * the quick log (the prayers when tracked, «ورد اليوم»). Then «تذكرة مختارة» and «في لحظات مثل هذه»; the reading lists
 * are on «الأبواب». A guest sees the same day: the app is local-first (owner 2026-12-11), its log is kept on this device.
 * A copy linked to an account is not a guest's: without a session the bar asks for the sign-in instead (SignInBar).
 * On the review day, until that week's review is saved, a quiet line under the bar invites «محاسبة الأسبوع» (beta notes
 * 2026-12; practice-core `homeReviewInvite`, home section `weekly-review`).
 * Every part is a home section's or «عاداتي»'s own component.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ClipboardCheck, ListChecks, LogIn } from 'lucide-react-native';
import { dayCompletion, fardEnabled, fardOn, FARD_PRAYERS, homeReviewInvite, type LocalDate } from '@thekra/practice-core';
import { openSignIn, usePracticeAccess } from '@/lib/auth/require-sign-in';
import { nowTime } from '@/lib/practice/format';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { WEEKLY_REVIEW_ROUTE } from '@/lib/practice/reminders';
import { useAuthStore } from '@/lib/stores/auth-store';
import { isSilentAct } from '@/lib/practice/reminder-interval';
import { usePlanDays } from '@/lib/practice/use-habits-hub';
import { HomeSection } from '@/components/home/HomeSections';
import { FardSection } from '@/components/practice/habits/FardSection';
import { space, useStyles, type Theme } from '@/theme';
import { BottomSheet, Button, ButtonPair, SectionDivider, Text } from '@/ui';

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
});

const openHabits = () => router.push('/habits');
const openWeeklyReview = () => router.push(WEEKLY_REVIEW_ROUTE);
const signInForDay = () => openSignIn(undefined, 'habits');

export function LayoutHome({ today }: { today: LocalDate }) {
  const access = usePracticeAccess();
  return (
    <>
      {access === 'open' ? <DayBar today={today} /> : access === 'signIn' ? <SignInBar /> : null}
      {access === 'open' ? <ReviewInvite today={today} /> : null}
      <HomeSection name="featured" today={today} />
      <HomeSection name="moments" today={today} before={<SectionDivider />} />
    </>
  );
}

/** The prayers (when tracked) and «ورد اليوم», in the sheet of «سجّل يومك». */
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

/** The top bar: where the day stands, and «سجّل يومك» opposite it. */
function DayBar({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const planDays = usePlanDays();
  const [open, setOpen] = useState(false);
  // A row inside the sheet can open another screen; the sheet must not stay over it.
  useFocusEffect(useCallback(() => () => setOpen(false), []));
  const mutedActs = usePracticeStore((s) => s.prefs.mutedActs);
  // An act saved «بلا تذكير» is never asked for (reminder-interval.ts).
  const asked = useMemo(() => dayCompletion(store, today, planDays).asked.filter((p) => !isSilentAct(p, mutedActs)), [store, today, planDays, mutedActs]);
  const tracksPrayers = fardEnabled(store);
  const marks = fardOn(store, today);
  const parts = [
    tracksPrayers ? t('homeLayout.summary.prayers', { done: FARD_PRAYERS.filter((p) => marks[p] !== null).length, total: FARD_PRAYERS.length }) : null,
    asked.length > 0 ? t('homeLayout.summary.habits', { done: asked.filter((p) => (p.log[today] ?? 0) > 0).length, total: asked.length }) : null,
  ].filter(Boolean);
  const hasLog = tracksPrayers || store.plans.length > 0;
  const handleOpen = useCallback(() => setOpen(true), []);
  const handleClose = useCallback(() => setOpen(false), []);
  const handleHabits = useCallback(() => {
    setOpen(false);
    openHabits();
  }, []);

  return (
    <View style={styles.bar}>
      <Text variant="small" tone="muted" style={styles.barText} numberOfLines={2}>
        {parts.length > 0 ? parts.join(' · ') : t('homeLayout.summary.empty')}
      </Text>
      <Button label={t('homeLayout.logDay')} icon={ListChecks} size="sm" onPress={handleOpen} />
      <BottomSheet
        visible={open}
        title={t('homeLayout.logDay')}
        onClose={handleClose}
        footer={
          <ButtonPair
            size="lg"
            primary={{ label: t('common.done'), onPress: handleClose }}
            secondary={{ label: t('homeLayout.openHabits'), variant: 'ghost', onPress: handleHabits }}
          />
        }
      >
        {hasLog ? (
          <DayLog today={today} />
        ) : (
          <Text variant="body" tone="muted">
            {t('homeLayout.sheetEmpty')}
          </Text>
        )}
      </BottomSheet>
    </View>
  );
}
