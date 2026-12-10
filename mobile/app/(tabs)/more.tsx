/**
 * «المزيد» (round 6 §1; src/lib/nav/more-menu.ts `MORE_MENU`, from practice-core `APP_MORE`): «لك» (استراتيجيات
 * العادات، المحفوظات، صحبة، بستان العادات), then «الإعدادات» (الحساب، الخصوصية والتشفير، التنبيهات، أوقات الصلاة، اللغة
 * والمظهر، عن ذكرى). No «تصفّح النصوص» and no people page. On a phone the two groups stack under the flower divider; on
 * a wide screen they sit side by side (the reference's two columns, C-03a). A members-only row asks a guest to sign in
 * first. Rows show their current value where there is one (the account e-mail, the city in the UI language, the
 * language).
 *
 * At the top, «شكل التطبيق للتجربة» (device pref `homeLayout`): the current app or one of the two trial layouts; the
 * tabs, the home and «عاداتي» follow it at once. In the trial layouts this screen is «حسابي», without «المحفوظات» (on
 * «الأبواب») and «استراتيجيات العادات» (inside «عاداتي») (`moreMenuFor`), and three more switches show under the layout
 * one: where the strategies and «رسائلي إلى نفسي» sit in «عاداتي», and the icon of «لحظة مجاهدة».
 */

import React, { useCallback } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Bell, Bookmark, Clock, Flower2, Info, Languages, Lightbulb, ShieldCheck, UserRound, Users, type LucideIcon } from 'lucide-react-native';
import { isSignedIn, openSignIn } from '@/lib/auth/require-sign-in';
import { moreAction, moreMenuFor, moreTitleKey, type MoreItem, type MoreKey } from '@/lib/nav/more-menu';
import { cityLabel } from '@/lib/practice/city-name';
import { HOME_LAYOUTS, parseTrialOption, TRIAL_OPTIONS, type HomeLayout, type PracticePrefs, type TrialPrefKey } from '@/lib/practice/prefs';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useAuthStore } from '@/lib/stores/auth-store';
import { AppHeader } from '@/components/nav/AppHeader';
import { space, useStyles, type Theme } from '@/theme';
import { ListRow, PageHeader, ProfileMark, Screen, SectionDivider, SectionHeader, SegmentTabs, Text } from '@/ui';

const ICONS: Record<MoreKey, LucideIcon> = {
  strategies: Lightbulb,
  saved: Bookmark,
  circles: Users,
  garden: Flower2,
  account: UserRound,
  privacy: ShieldCheck,
  notifications: Bell,
  'prayer-times': Clock,
  appearance: Languages,
  about: Info,
};

/** From this width the two groups share a row (tablets, foldables open). */
const TWO_COLUMNS = 720;

/** The trial switches under «شكل التطبيق للتجربة»: the pref each one sets and its i18n group. */
const TRIAL_SWITCHES: readonly { pref: TrialPrefKey; labels: string }[] = [
  { pref: 'strategiesPlace', labels: 'homeLayout.options.strategies' },
  { pref: 'messagesPlace', labels: 'homeLayout.options.messages' },
  { pref: 'momentIcon', labels: 'homeLayout.options.momentIcon' },
];

const OPTION_ITEMS = TRIAL_OPTIONS.map((n) => ({ key: String(n), label: String(n) }));

const makeStyles = (_t: Theme) => ({
  group: { gap: space.xs },
  option: { gap: space.xs, paddingTop: space.sm },
  columns: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: space['3xl'] },
  column: { flex: 1, minWidth: 0 },
});

export default function MoreScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles(makeStyles);
  const { width } = useWindowDimensions();
  const email = useAuthStore((s) => s.user?.email ?? null);
  const city = usePracticeStore((s) => s.prefs.prayer?.city ?? null);
  const layout = usePracticeStore((s) => s.prefs.homeLayout);
  const english = i18n.language === 'en';

  const values: Partial<Record<MoreKey, string>> = {
    account: email ?? t('settings.signIn'),
    'prayer-times': city ? cityLabel(city, english ? 'en' : 'ar') : t('prayerTimes.notSet'),
    appearance: english ? t('settings.languageEn') : t('settings.languageAr'),
  };

  function open(entry: MoreItem) {
    const action = moreAction(entry, isSignedIn());
    if (action.kind === 'signIn') openSignIn(action.next);
    else router.push(action.href);
  }

  const groups = moreMenuFor(layout).map((group) => (
    <View key={group.key} style={styles.group}>
      <SectionHeader title={t(group.titleKey)} size="heading" />
      <View>
        {group.items.map((entry, i) => (
          <ListRow
            key={entry.key}
            icon={ICONS[entry.key]}
            leading={entry.key === 'account' && email ? <ProfileMark size={28} /> : undefined}
            title={t(entry.labelKey)}
            value={values[entry.key]}
            chevron
            last={i === group.items.length - 1}
            onPress={() => open(entry)}
          />
        ))}
      </View>
    </View>
  ));

  return (
    <Screen>
      <AppHeader />
      <LayoutSwitch />
      <PageHeader title={t(moreTitleKey(layout))} />
      {width >= TWO_COLUMNS ? (
        <View style={styles.columns}>
          {groups.map((g, i) => (
            <View key={i} style={styles.column}>
              {g}
            </View>
          ))}
        </View>
      ) : (
        groups.map((g, i) => (
          <React.Fragment key={i}>
            {i > 0 ? <SectionDivider /> : null}
            {g}
          </React.Fragment>
        ))
      )}
    </Screen>
  );
}

/** «شكل التطبيق للتجربة»: switches the layout on this device right away. */
function LayoutSwitch() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const layout = usePracticeStore((s) => s.prefs.homeLayout);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  const items = HOME_LAYOUTS.map((key) => ({ key, label: t(`homeLayout.switch.${key}`) }));
  const handleChange = useCallback((next: HomeLayout) => setPrefs((p) => ({ ...p, homeLayout: next })), [setPrefs]);
  return (
    <View style={styles.group}>
      <SectionHeader title={t('homeLayout.switch.title')} lead={t('homeLayout.switch.lead')} size="heading" />
      <SegmentTabs items={items} value={layout} onChange={handleChange} />
      {layout === 'current' ? null : TRIAL_SWITCHES.map((entry) => <TrialSwitch key={entry.pref} pref={entry.pref} labels={entry.labels} />)}
    </View>
  );
}

/** One compact «1 · 2 · 3» switch of the trial layouts, with the name of the current option under it. */
function TrialSwitch({ pref, labels }: { pref: TrialPrefKey; labels: string }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const value = usePracticeStore((s) => s.prefs[pref]);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  const handleChange = useCallback(
    (next: string) => setPrefs((p): PracticePrefs => ({ ...p, [pref]: parseTrialOption(Number(next)) })),
    [setPrefs, pref],
  );
  return (
    <View style={styles.option}>
      <Text variant="label">{t(`${labels}.title`)}</Text>
      <SegmentTabs items={OPTION_ITEMS} value={String(value)} onChange={handleChange} />
      <Text variant="caption" tone="muted">
        {t(`${labels}.${value}`)}
      </Text>
    </View>
  );
}
