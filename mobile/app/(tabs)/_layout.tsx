/**
 * Bottom tab bar, three tabs (owner round 5, §1 IA): «الرئيسية» · «عاداتي» · «المزيد», in reading order (Home at the
 * start: the right in Arabic, the left in English), in the website's look (background fill, hairline on top, thin
 * lucide icons, Plex labels, the primary colour for the current tab). The current tab's icon sits in a soft green pill;
 * the others have none (`tabIconLook`). «عاداتي» is for members (a guest's tap opens «تسجيل الدخول» first). The tab
 * names are the shared navigation map's (src/lib/nav/more-menu.ts `TABS`, tested). The old `record` and `settings`
 * tabs stay as hidden redirects, so older links and notifications land on «عاداتي › سجلّي» and «المزيد».
 *
 * Height and bottom padding add the safe-area inset (home indicator, Android's edge-to-edge navigation bar): the tab
 * bar uses a custom height as is, so the inset has to be in it.
 *
 * «شكل التطبيق للتجربة» (device pref `homeLayout`, switched in «المزيد»): the trial layouts show «الأبواب» and retitle
 * «المزيد» «حسابي»; layout a also takes «عاداتي» out of the bar (the home opens it). `LAYOUT_TABS` lists each bar; a
 * tab not in it keeps its route (`href: null`). The trial layouts are local-first: «عاداتي» opens for a guest too, with
 * the data on this device. The current app's bar is unchanged.
 */

import React from 'react';
import { View, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DoorOpen, Ellipsis, House, Sprout, UserRound, type LucideIcon } from 'lucide-react-native';
import { isSignedIn, openSignIn } from '@/lib/auth/require-sign-in';
import { LAYOUT_TABS, moreTitleKey } from '@/lib/nav/more-menu';
import { TAB_PILL, tabIconLook } from '@/lib/nav/tab-bar';
import { usePracticeStore } from '@/lib/practice/practice-store';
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

const HomeIcon = icon(House);
const HabitsIcon = icon(Sprout);
const MoreIcon = icon(Ellipsis);
const DoorsIcon = icon(DoorOpen);
const AccountIcon = icon(UserRound);

/** «عاداتي» of the current app is for members: a guest's tap opens «تسجيل الدخول», then the tab (owner, 2026-11-01). */
const membersOnly = (next: string) => ({
  tabPress: (event: { preventDefault: () => void }) => {
    if (isSignedIn()) return;
    event.preventDefault();
    openSignIn(next);
  },
});

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function TabLayout() {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const c = theme.colors;
  const layout = usePracticeStore((s) => s.prefs.homeLayout);
  const shown = LAYOUT_TABS[layout];
  const inBar = (name: (typeof shown)[number]) => (shown.includes(name) ? {} : { href: null });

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
      <Tabs.Screen name="doors" options={{ title: t('tabs.doors'), tabBarIcon: DoorsIcon, ...inBar('doors') }} />
      <Tabs.Screen
        name="habits"
        options={{ title: t('tabs.habits'), tabBarIcon: HabitsIcon, ...inBar('habits') }}
        listeners={layout === 'current' ? membersOnly('/habits') : undefined}
      />
      <Tabs.Screen
        name="more"
        options={{ title: t(moreTitleKey(layout)), tabBarIcon: layout === 'current' ? MoreIcon : AccountIcon }}
      />
      {/* Older routes, kept as redirects and out of the bar. */}
      <Tabs.Screen name="record" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
    </Tabs>
  );
}
