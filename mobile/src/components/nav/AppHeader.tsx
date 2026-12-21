/**
 * The app header on every tab: the wordmark «ذكرى» with the tagline («لِمَن كَانَ لَهُۥ قَلْبٌ», the site header's
 * `.brand-message`) right next to it, and, for a member, ONE generic icon button «لحظة مجاهدة» on the opposite,
 * inline-end side (owner round 5, F-32 a / F-09). It names nothing personal: the moment screen picks the program in
 * focus on this device. Its icon is a hand holding a heart (the owner's choice, 2026-12-11). The side menu is gone;
 * its screens are in the «حسابي» tab. On the home tab (`search`) a search button opens the global search (owner,
 * 2026-12-20), before the moment button.
 */

import React, { useCallback } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { HandHeart, Search } from 'lucide-react-native';
import { setMomentSource } from '@/lib/practice/practice-store';
import { useAuthStore } from '@/lib/stores/auth-store';
import { space, useStyles, useTheme, type Theme } from '@/theme';
import { BrandBar, IconButton, Text } from '@/ui';

const makeStyles = (t: Theme) => ({
  /** `.brand-message`: Amiri Quran, muted, after a hairline (English: the UI face). */
  tagline: {
    borderStartWidth: 1,
    borderStartColor: t.colors.border,
    paddingStart: space.md,
    ...(t.english ? {} : { fontSize: 15, lineHeight: 28 }),
  },
  actions: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xs },
});

/** The tagline is Quran text (Qaf 50:37) in Arabic, so it takes the Quran face; English reads it in the UI face. */
function Tagline() {
  const { t } = useTranslation();
  const { english } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <Text variant={english ? 'caption' : 'quran'} tone="muted" style={styles.tagline} numberOfLines={english ? 2 : 1}>
      {t('app.tagline')}
    </Text>
  );
}

export function AppHeader({ search }: { search?: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const signedIn = useAuthStore((s) => s.user !== null);
  const handleMoment = useCallback(() => {
    setMomentSource(null);
    router.push('/practice/moment');
  }, []);
  const handleSearch = useCallback(() => router.push('/search'), []);
  const moment = signedIn ? <IconButton icon={HandHeart} label={t('sinProgram.moment.title')} tone="default" bordered onPress={handleMoment} /> : null;
  const end = search ? (
    <View style={styles.actions}>
      <IconButton icon={Search} label={t('search.open')} tone="default" bordered onPress={handleSearch} />
      {moment}
    </View>
  ) : (
    moment ?? undefined
  );
  return <BrandBar tagline={<Tagline />} end={end} />;
}
