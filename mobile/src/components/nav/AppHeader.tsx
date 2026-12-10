/**
 * The app header on every tab: the wordmark «ذكرى» with the tagline («لِمَن كَانَ لَهُۥ قَلْبٌ», the site header's
 * `.brand-message`) right next to it, and, for a member, ONE generic icon button «لحظة مجاهدة» on the opposite,
 * inline-end side (owner round 5, F-32 a / F-09). It names nothing personal: the moment screen picks the program in
 * focus on this device. The side menu is gone; its screens are in the «المزيد» tab.
 *
 * The trial layouts («شكل التطبيق للتجربة») try three icons for it (device pref `momentIcon`); the current app keeps
 * the life buoy.
 */

import React, { useCallback } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Anchor, HandHeart, LifeBuoy, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import type { TrialOption } from '@/lib/practice/prefs';
import { setMomentSource, usePracticeStore } from '@/lib/practice/practice-store';
import { useAuthStore } from '@/lib/stores/auth-store';
import { space, useStyles, useTheme, type Theme } from '@/theme';
import { BrandBar, IconButton, Text } from '@/ui';

/** The trial icons of «لحظة مجاهدة»: 1 عون, 2 ثبات, 3 حماية. */
const TRIAL_MOMENT_ICONS: Record<TrialOption, LucideIcon> = { 1: HandHeart, 2: Anchor, 3: ShieldCheck };

const makeStyles = (t: Theme) => ({
  /** `.brand-message`: Amiri Quran, muted, after a hairline (English: the UI face). */
  tagline: {
    borderStartWidth: 1,
    borderStartColor: t.colors.border,
    paddingStart: space.md,
    ...(t.english ? {} : { fontSize: 15, lineHeight: 28 }),
  },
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

export function AppHeader() {
  const { t } = useTranslation();
  const signedIn = useAuthStore((s) => s.user !== null);
  const momentIcon = usePracticeStore((s) => (s.prefs.homeLayout === 'current' ? LifeBuoy : TRIAL_MOMENT_ICONS[s.prefs.momentIcon]));
  const handleMoment = useCallback(() => {
    setMomentSource(null);
    router.push('/practice/moment');
  }, []);
  return (
    <BrandBar
      tagline={<Tagline />}
      end={signedIn ? <IconButton icon={momentIcon} label={t('sinProgram.moment.title')} tone="default" bordered onPress={handleMoment} /> : undefined}
    />
  );
}
