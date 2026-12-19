/**
 * Bottom tab bar, four tabs (owner 2026-12-11): «الرئيسية» · «الأبواب» · «عاداتي» · «حسابي», in reading order (Home at
 * the start: the right in Arabic, the left in English), in the website's look (background fill, hairline on top, thin
 * lucide icons, Plex labels, the primary colour for the current tab). The current tab's icon sits in a soft green pill;
 * the others have none (`tabIconLook`). The app is local-first: «عاداتي» opens for a guest too, with the data on this
 * device. The old `record` and `settings` tabs stay as hidden redirects, so older links and notifications land on
 * «عاداتي › السجل» and «حسابي».
 *
 * Height and bottom padding add the safe-area inset (home indicator, Android's edge-to-edge navigation bar): the tab
 * bar uses a custom height as is, so the inset has to be in it.
 */

import React from 'react';
import { View, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import type { BottomTabBarButtonProps } from 'expo-router/tabs';
import { PlatformPressable } from 'expo-router/react-navigation';
import type { AppTourStep } from '@thekra/practice-core';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DoorOpen, House, Sprout, UserRound, type LucideIcon } from 'lucide-react-native';
import { TAB_PILL, tabIconLook } from '@/lib/nav/tab-bar';
import { TourTarget } from '@/components/tour/TourTarget';
import { radius, useTheme } from '@/theme';

/**
 * Tab bar height above the safe-area inset: the 28-high pill every tab reserves, the 12 label on its own line, and the
 * paddings (62 squeezed the label once every tab had the pill box).
 */
const TAB_BAR_BASE_HEIGHT = 68;
const TAB_BAR_PADDING = 6;
const ICON_SIZE = 23;

interface ITabIconProps {
  color: ColorValue;
  focused: boolean;
}

/** One tab icon: the glyph, in a soft pill when its tab is current. */
function TabGlyph({ glyph: Glyph, color, focused }: ITabIconProps & { glyph: LucideIcon }) {
  const { colors } = useTheme();
  const look = tabIconLook(focused, colors);
  return (
    <View style={{ ...TAB_PILL, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: look.pill }}>
      <Glyph size={ICON_SIZE} color={color as string} strokeWidth={look.strokeWidth} absoluteStrokeWidth />
    </View>
  );
}

const icon = (glyph: LucideIcon) =>
  function TabIcon(props: ITabIconProps) {
    return <TabGlyph glyph={glyph} {...props} />;
  };

/** The wrapper takes the tab's share of the bar, as the button did. */
const TOUR_TAB_FILL = { flex: 1 };

/** A tab button the tour points at (`TourTarget`), drawn as the default one. */
const tourButton = (step: AppTourStep) =>
  function TourTabButton(props: BottomTabBarButtonProps) {
    return (
      <TourTarget step={step} style={TOUR_TAB_FILL}>
        <PlatformPressable {...props} />
      </TourTarget>
    );
  };

const DoorsTabButton = tourButton('doors');
const HabitsTabButton = tourButton('habits');
const AccountTabButton = tourButton('account');

const HomeIcon = icon(House);
const HabitsIcon = icon(Sprout);
const DoorsIcon = icon(DoorOpen);
const AccountIcon = icon(UserRound);

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function TabLayout() {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const c = theme.colors;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.dark ? c.ring : c.primary,
        tabBarInactiveTintColor: c.mutedForeground,
        tabBarStyle: {
          backgroundColor: c.background,
          borderTopColor: c.border,
          borderTopWidth: 1,
          height: TAB_BAR_BASE_HEIGHT + insets.bottom,
          paddingTop: TAB_BAR_PADDING,
          paddingBottom: insets.bottom + TAB_BAR_PADDING,
          elevation: 0,
        },
        tabBarLabelStyle: { fontFamily: theme.font('medium'), fontSize: 13 },
        tabBarIconStyle: TAB_PILL,
        sceneStyle: { backgroundColor: c.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: HomeIcon }} />
      <Tabs.Screen name="doors" options={{ title: t('tabs.doors'), tabBarIcon: DoorsIcon, tabBarButton: DoorsTabButton }} />
      <Tabs.Screen name="habits" options={{ title: t('tabs.habits'), tabBarIcon: HabitsIcon, tabBarButton: HabitsTabButton }} />
      <Tabs.Screen name="more" options={{ title: t('tabs.account'), tabBarIcon: AccountIcon, tabBarButton: AccountTabButton }} />
      {/* Older routes, kept as redirects and out of the bar. */}
      <Tabs.Screen name="record" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
    </Tabs>
  );
}
