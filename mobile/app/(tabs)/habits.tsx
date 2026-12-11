/**
 * «عاداتي» (owner round 6, §2; docs/plan/2026-11-09-owner-round-6.md): ONE place for the practice, with the
 * reference's underline tabs «اليوم · العادات · الأعمال الدورية · محاسبتي · سجلّي» (src/components/practice/habits/*).
 * The tab is the `?tab=` param (`/habits?tab=review`), so a deep link, a notification or another screen can open it;
 * the old `?tab=wird` opens «اليوم» (hub-view `parseHabitsTab`). Members only: the tab bar asks a guest to sign in
 * first; this covers a link or a notification. The app header (wordmark and «لحظة مجاهدة») is first.
 *
 * In the trial layouts («المزيد» › «شكل التطبيق للتجربة», `homeLayout` a or b; owner 2026-12-11) the tabs are «الكل ·
 * عاداتي · فرائضي · توبتي · الأعمال الدورية · السجل», «الكل» first and open by default: the current app's «اليوم» without
 * «صحبتك» (hub-view `parseLayoutHabitsTab`: the current keys still open the closest tab; `?tab=review` opens «محاسبتي»
 * under «السجل»). Six labels take the dense row, which scrolls sideways on a phone. The page title «عاداتي» carries the
 * «رسائلي» button on every tab. The trial layouts are local-first: a guest uses «عاداتي» with the data on this device
 * (no sign-in gate; sync runs only for a member), and a calm card asks a guest with data to sign in, at most weekly.
 */

import React, { useCallback } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Mail } from 'lucide-react-native';
import { useRequireSignIn } from '@/lib/auth/require-sign-in';
import {
  HABITS_TABS,
  LAYOUT_HABITS_TABS,
  parseHabitsTab,
  parseLayoutHabitsTab,
  type HabitsTab,
  type LayoutHabitsTab,
} from '@/lib/practice/hub-view';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useHubDays } from '@/lib/practice/use-habits-hub';
import { AppHeader } from '@/components/nav/AppHeader';
import { HabitsListTab } from '@/components/practice/habits/HabitsListTab';
import { LayoutHabitsBody } from '@/components/practice/habits/LayoutHabitsBody';
import { PrayersTab, TawbaTab } from '@/components/practice/habits/LayoutTabs';
import { PeriodicTab } from '@/components/practice/habits/PeriodicTab';
import { GuestSignInReminder } from '@/components/practice/habits/GuestSignInReminder';
import { RecordTab } from '@/components/practice/habits/RecordTab';
import { ReviewTab } from '@/components/practice/habits/ReviewTab';
import { TodayTab } from '@/components/practice/habits/TodayTab';
import { space, useStyles, type Theme } from '@/theme';
import { Button, PageHeader, Screen, Skeleton, UnderlineTabs, type SegmentItem } from '@/ui';

const SKELETON_ROWS = ['r1', 'r2', 'r3'];

/** The tab labels are the nav map's names (tested in navigation.test.ts). */
const TAB_LABEL_KEYS: Record<HabitsTab, string> = {
  today: 'habitsTab.tabs.today',
  habits: 'habitsTab.tabs.habits',
  periodic: 'habitsTab.tabs.periodic',
  review: 'habitsTab.tabs.review',
  record: 'habitsTab.tabs.record',
};

const LAYOUT_TAB_LABEL_KEYS: Record<LayoutHabitsTab, string> = {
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
});

export default function HabitsScreen() {
  const hydrated = usePracticeStore((s) => s.hydrated);
  const layout = usePracticeStore((s) => s.prefs.homeLayout);
  // The layout is a device pref: until it is read, neither screen (nor the current app's sign-in gate) is chosen.
  if (!hydrated) {
    return (
      <Screen>
        <AppHeader />
        <HabitsSkeleton />
      </Screen>
    );
  }
  return layout === 'current' ? <CurrentHabitsScreen /> : <LayoutHabitsScreen />;
}

function CurrentHabitsScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = parseHabitsTab(params.tab);
  const hydrated = usePracticeStore((s) => s.hydrated);
  const signedIn = useRequireSignIn(`/habits?tab=${tab}`);
  const { today } = useHubDays();
  const items: SegmentItem<HabitsTab>[] = HABITS_TABS.map((key) => ({ key, label: t(TAB_LABEL_KEYS[key]) }));
  const handleTab = useCallback((next: HabitsTab) => router.setParams({ tab: next }), []);
  const ready = signedIn && hydrated;
  return (
    <Screen>
      <AppHeader />
      <UnderlineTabs items={items} value={tab} onChange={handleTab} accessibilityLabel={t('tabs.habits')} />
      {!ready ? (
        <HabitsSkeleton />
      ) : tab === 'today' ? (
        <TodayTab today={today} />
      ) : tab === 'habits' ? (
        <HabitsListTab today={today} />
      ) : tab === 'periodic' ? (
        <PeriodicTab today={today} />
      ) : tab === 'review' ? (
        <ReviewTab today={today} />
      ) : (
        <RecordTab />
      )}
    </Screen>
  );
}

const openSelfMessages = () => router.push('/practice/self-messages');

/** «عاداتي» of the trial layouts: six tabs; «محاسبتي» has no tab but still opens from its links, under «السجل». */
function LayoutHabitsScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = parseLayoutHabitsTab(params.tab);
  const showsReview = tab === 'record' && parseHabitsTab(params.tab) === 'review';
  const { today } = useHubDays();
  const items: SegmentItem<LayoutHabitsTab>[] = LAYOUT_HABITS_TABS.map((key) => ({ key, label: t(LAYOUT_TAB_LABEL_KEYS[key]) }));
  const handleTab = useCallback((next: LayoutHabitsTab) => router.setParams({ tab: next }), []);
  return (
    <Screen>
      <AppHeader />
      <PageHeader
        title={t('tabs.habits')}
        action={<Button label={t('homeLayout.messagesButton')} icon={Mail} variant="outline" onPress={openSelfMessages} accessibilityLabel={t('habitsHub.messages.title')} />}
      />
      <GuestSignInReminder />
      <UnderlineTabs dense items={items} value={tab} onChange={handleTab} accessibilityLabel={t('tabs.habits')} />
      {tab === 'all' ? (
        <TodayTab today={today} showCircles={false} />
      ) : tab === 'habits' ? (
        <LayoutHabitsBody today={today} />
      ) : tab === 'prayers' ? (
        <PrayersTab today={today} />
      ) : tab === 'tawba' ? (
        <TawbaTab />
      ) : tab === 'periodic' ? (
        <PeriodicTab today={today} />
      ) : showsReview ? (
        <ReviewTab today={today} />
      ) : (
        <RecordTab />
      )}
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
