/**
 * «هدوء عند تمام اليوم»: when the day's last task is ticked, the page goes quiet for at most 1.6 s with one line in the middle and a
 * second slow pulse after the success haptic; any touch ends it at once. A fade only, so «تقليل الحركة» keeps it as is.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import type { LocalDate } from '@thekra/practice-core';
import { shortDayTitle } from '@/lib/practice/calendar-grid';
import { dayDoneLineKey } from '@/lib/practice/day-done';
import { useDateNames } from '@/lib/practice/use-habits-hub';
import { space, useStyles, useTheme, type Theme } from '@/theme';
import { Text } from '@/ui';

const HOLD_MS = 1600;
const FADE_IN_MS = 400;
const FADE_OUT_MS = 400;
const SECOND_PULSE_MS = 260;

const makeStyles = (t: Theme) => ({
  fill: { flex: 1 },
  veil: { flex: 1, backgroundColor: t.colors.background, alignItems: 'center' as const, justifyContent: 'center' as const, padding: space['2xl'] },
  texts: { alignItems: 'center' as const, gap: space.sm, maxWidth: 360 },
});

/** `at` changes each time a tick finishes the day; null, or the value it mounted with, shows nothing. */
export function StillnessOverlay({ at, today }: { at: number | null; today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const names = useDateNames();
  const [shownAt, setShownAt] = useState<number | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;

  const end = useCallback(() => {
    Animated.timing(opacity, { toValue: 0, duration: FADE_OUT_MS, useNativeDriver: true }).start(() => setShownAt(null));
  }, [opacity]);

  // A finish from before the overlay was shown (the idea just turned on) is not answered.
  const mountedAt = useRef(at);

  useEffect(() => {
    if (at === null || at === mountedAt.current) return;
    setShownAt(at);
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 0.97, duration: FADE_IN_MS, useNativeDriver: true }).start();
    AccessibilityInfo.announceForAccessibility(t('practice.celebrate.dayDone'));
    const pulse = setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), SECOND_PULSE_MS);
    const hold = setTimeout(end, HOLD_MS);
    return () => {
      clearTimeout(pulse);
      clearTimeout(hold);
    };
  }, [at, opacity, end, t]);

  if (shownAt === null) return null;
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={end}>
      <Pressable style={styles.fill} onPressIn={end} accessibilityRole="button" accessibilityHint={t('logMoment.stillHint')}>
        <Animated.View style={[styles.veil, { opacity }]}>
          <View style={styles.texts}>
            <Text variant="small" tone="muted">
              {shortDayTitle(today, names)}
            </Text>
            <Text variant="title" align="center" style={{ color: colors.foreground }}>
              {t('practice.celebrate.dayDone')}
            </Text>
            <Text variant="body" tone="link" align="center">
              {t(dayDoneLineKey(today))}
            </Text>
          </View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}
