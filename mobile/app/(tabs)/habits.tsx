/**
 * «عاداتي» (owner round 6, §2; owner 2026-12-11): the tabs «الكل · عاداتي · فرائضي · توباتي · الأعمال الدورية · السجل»,
 * «الكل» first and open by default (the day's overview, without «صحبتك»). The tab is the `?tab=` param, so a deep link,
 * a notification or another screen can open it: the round-6 keys still open the closest tab (hub-view
 * `parseLayoutHabitsTab`: `today` and the old `wird` open «الكل», `?tab=review` opens «محاسبة النفس» under «السجل»). Six labels
 * take the dense row, which scrolls sideways on a phone. The app header (wordmark and «لحظة مجاهدة») is first, then the
 * page title «عاداتي» with the «محاسبة النفس» (beta notes 2026-12: testers did not find it under «السجل») and «رسائلي» buttons
 * on every tab. The app is local-first: a guest uses «عاداتي» with the data
 * on this device (no sign-in gate; sync runs only for a member), and a calm card asks a guest with data to sign in, at
 * most weekly. A copy linked to an account is not a guest's: without a session it is not shown, and the tab asks for the
 * sign-in in its place.
 */

import React, { useCallback, useRef } from 'react';
import { View, type ScrollView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CalendarDays, ClipboardCheck, LayoutGrid, LogIn, Mail, Repeat, RotateCcw, Sprout, SunMoon, type LucideIcon } from 'lucide-react-native';
import { openSignIn, usePracticeAccess } from '@/lib/auth/require-sign-in';
import { LAYOUT_HABITS_TABS, parseHabitsTab, parseLayoutHabitsTab, type LayoutHabitsTab } from '@/lib/practice/hub-view';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useHubDays } from '@/lib/practice/use-habits-hub';
import { AppHeader } from '@/components/nav/AppHeader';
import { HabitsListTab } from '@/components/practice/habits/HabitsListTab';
import { PrayersTab, TawbaTab } from '@/components/practice/habits/LayoutTabs';
import { PeriodicTab } from '@/components/practice/habits/PeriodicTab';
import { GuestSignInReminder } from '@/components/practice/habits/GuestSignInReminder';
import { RecordTab } from '@/components/practice/habits/RecordTab';
import { ReviewTab } from '@/components/practice/habits/ReviewTab';
import { TodayTab } from '@/components/practice/habits/TodayTab';
import { HabitsTour } from '@/components/tour/HabitsTour';
import { TourTarget } from '@/components/tour/TourTarget';
import { space, useStyles, type Theme } from '@/theme';
import { Button, EmptyState, PageHeader, Screen, Skeleton, UnderlineTabs, type SegmentItem } from '@/ui';

const SKELETON_ROWS = ['r1', 'r2', 'r3'];

/** One icon per tab (owner round 8, R5), the same on the site (`habits-tabs.ts`). */
const TAB_ICONS: Record<LayoutHabitsTab, LucideIcon> = {
  all: LayoutGrid,
  habits: Sprout,
  prayers: SunMoon,
  tawba: RotateCcw,
  periodic: Repeat,
  record: CalendarDays,
};

const TAB_LABEL_KEYS: Record<LayoutHabitsTab, string> = {
  all: 'homeLayout.habitsTabs.all',
  habits: 'homeLayout.habitsTabs.habits',
  prayers: 'homeLayout.habitsTabs.prayers',
  tawba: 'homeLayout.habitsTabs.tawba',
  periodic: 'homeLayout.habitsTabs.periodic',
  record: 'homeLayout.habitsTabs.record',
};

const makeStyles = (t: Theme) => ({
  skeleton: { gap: space.md },
  skeletonRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  skeletonTexts: { flex: 1, gap: space.sm },
  headerActions: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.sm },
});

const openSelfMessages = () => router.push('/practice/self-messages');
const openReview = () => router.setParams({ tab: 'review' });
const signInForHabits = () => openSignIn('/habits', 'habits');

/** Six tabs; «محاسبة النفس» has no tab but still opens from its links, under «السجل». */
export default function HabitsScreen() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const params = useLocalSearchParams<{ tab?: string; part?: string }>();
  const hydrated = usePracticeStore((s) => s.hydrated);
  const access = usePracticeAccess();
  const tab = parseLayoutHabitsTab(params.tab);
  const showsReview = tab === 'record' && parseHabitsTab(params.tab) === 'review';
  const { today } = useHubDays();
  const items: SegmentItem<LayoutHabitsTab>[] = LAYOUT_HABITS_TABS.map((key) => ({ key, label: t(TAB_LABEL_KEYS[key]), icon: TAB_ICONS[key] }));
  const handleTab = useCallback((next: LayoutHabitsTab) => router.setParams({ tab: next }), []);
  const scrollRef = useRef<ScrollView>(null);
  // The device store first: the sign-in reminder decides once from the stored time when it last showed.
  if (access === 'signIn') {
    return (
      <Screen tabRoot>
        <AppHeader />
        <EmptyState
          icon={LogIn}
          message={t('auth.prompt.habits.title')}
          hint={t('auth.prompt.habits.message')}
          actionLabel={t('auth.signInNow')}
          onAction={signInForHabits}
        />
      </Screen>
    );
  }
  if (!hydrated || access === 'pending') {
    return (
      <Screen tabRoot>
        <AppHeader />
        <HabitsSkeleton />
      </Screen>
    );
  }
  return (
    // فيها حقول (عدد أيام القضاء مثلًا)، فتُرفع فوق لوحة المفاتيح.
    <Screen tabRoot keyboard scrollRef={scrollRef}>
      <AppHeader />
      <PageHeader title={t('tabs.habits')}>
        {/* Under the title, not on its line: the title's line gives an action half the width, too narrow for both. */}
        <View style={styles.headerActions}>
          <Button label={t('habitsTab.tabs.review')} icon={ClipboardCheck} variant="outline" size="sm" onPress={openReview} />
          <TourTarget step="messages">
            <Button label={t('homeLayout.messagesButton')} icon={Mail} variant="outline" size="sm" onPress={openSelfMessages} accessibilityLabel={t('habitsHub.messages.title')} />
          </TourTarget>
        </View>
      </PageHeader>
      <GuestSignInReminder />
      <TourTarget step="tabs">
        <UnderlineTabs dense items={items} value={tab} onChange={handleTab} accessibilityLabel={t('tabs.habits')} />
      </TourTarget>
      {tab === 'all' ? (
        <TodayTab today={today} />
      ) : tab === 'habits' ? (
        <HabitsListTab today={today} />
      ) : tab === 'prayers' ? (
        <PrayersTab today={today} />
      ) : tab === 'tawba' ? (
        <TawbaTab />
      ) : tab === 'periodic' ? (
        <PeriodicTab today={today} />
      ) : showsReview ? (
        <ReviewTab today={today} weekFirst={params.part === 'week'} />
      ) : (
        <RecordTab />
      )}
      {/* «جولة عاداتي» runs over «الكل» only: the first time it shows, or from its quiet link at the end. */}
      {tab === 'all' ? <HabitsTour scrollRef={scrollRef} /> : null}
    </Screen>
  );
}

/** The shape of a tab while the device store loads: a title row, then three rows. */
function HabitsSkeleton() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.skeleton} accessibilityLabel={t('common.loading')}>
      <Skeleton width="45%" height={26} />
      {SKELETON_ROWS.map((key) => (
        <View key={key} style={styles.skeletonRow}>
          <Skeleton width={28} height={28} round />
          <View style={styles.skeletonTexts}>
            <Skeleton width="55%" height={18} />
            <Skeleton width="35%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}
