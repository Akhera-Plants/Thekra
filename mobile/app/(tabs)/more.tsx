/**
 * «حسابي», the last tab (round 6 §1; owner 2026-12-11; src/lib/nav/more-menu.ts `ACCOUNT_MENU`, from practice-core
 * `APP_MORE`): «لك» (بستان العادات), then «الإعدادات» (الحساب، الخصوصية والتشفير، التنبيهات، اللغة والمظهر، عن ذكرى).
 * «المحفوظات» is on «الأبواب» and «استراتيجيات العادات» inside «عاداتي»; «أوقات الصلاة» and «صحبة» are not shown for now
 * (their screens stay). On a phone the two groups stack under the flower divider; on a wide screen they sit side by side
 * (the reference's two columns, C-03a). A members-only row asks a guest to sign in first. Rows show their current value
 * where there is one (the account e-mail, the language). «جولة في ذكرى» replays the first-launch tour from «الرئيسية». «وضع الملاحظات» at the end shows or hides the testers' «ملاحظة»
 * button on every screen.
 */

import React, { useCallback } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Bell, Bookmark, Clock, Flower2, Info, Languages, Lightbulb, ShieldCheck, Signpost, UserRound, Users, type LucideIcon } from 'lucide-react-native';
import { isSignedIn, openSignIn } from '@/lib/auth/require-sign-in';
import { ACCOUNT_MENU, moreAction, type MoreItem, type MoreKey } from '@/lib/nav/more-menu';
import { useAuthStore } from '@/lib/stores/auth-store';
import { useBetaNotesStore } from '@/lib/stores/beta-notes-store';
import { useTourStore } from '@/lib/tour/tour-store';
import { AppHeader } from '@/components/nav/AppHeader';
import { space, useStyles, type Theme } from '@/theme';
import { ListRow, PageHeader, ProfileMark, Screen, SectionDivider, SectionHeader, SwitchRow } from '@/ui';

/** Every nav-map row's icon (the rows «حسابي» leaves out keep theirs, so a row that comes back has one). */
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

const makeStyles = (_t: Theme) => ({
  group: { gap: space.xs },
  columns: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: space['3xl'] },
  column: { flex: 1, minWidth: 0 },
});

export default function MoreScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles(makeStyles);
  const { width } = useWindowDimensions();
  const email = useAuthStore((s) => s.user?.email ?? null);
  const english = i18n.language === 'en';
  const isNotesMode = useBetaNotesStore((s) => s.isEnabled);
  const setNotesMode = useBetaNotesStore((s) => s.setEnabled);
  const startTour = useTourStore((s) => s.start);
  const handleTour = useCallback(() => {
    router.navigate('/');
    startTour();
  }, [startTour]);

  const values: Partial<Record<MoreKey, string>> = {
    account: email ?? t('settings.signIn'),
    appearance: english ? t('settings.languageEn') : t('settings.languageAr'),
  };

  function open(entry: MoreItem) {
    const action = moreAction(entry, isSignedIn());
    if (action.kind === 'signIn') openSignIn(action.next);
    else router.push(action.href);
  }

  const groups = ACCOUNT_MENU.map((group) => (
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
      <PageHeader title={t('tabs.account')} />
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
      <ListRow icon={Signpost} title={t('tour.replay')} chevron last onPress={handleTour} />
      <SectionDivider />
      <SwitchRow
        label={t('betaNotes.mode')}
        hint={t('betaNotes.modeHint')}
        value={isNotesMode}
        onValueChange={(v) => void setNotesMode(v)}
      />
    </Screen>
  );
}
