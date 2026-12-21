/**
 * «قمر يكبر مع الشهر»: a small moon for the Hijri month. It starts as a thin crescent on the month's first day and grows with
 * each complete day, full at {@link MOON_FULL_DAYS} (70% of a month); it never wanes within the month. A growth glides
 * over 800 ms; with «تقليل الحركة» the shape changes at once.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Path } from 'react-native-svg';
import { space, useStyles, useTheme, type Theme } from '@/theme';
import { Text } from '@/ui';
import { useReduceMotion } from './use-reduce-motion';

/** Complete days that make the full moon: 70% of a month, the «رسوخ» bar. */
export const MOON_FULL_DAYS = 21;
/** The thin crescent of the month's first day. */
const MOON_MIN = 0.08;
const GROW_MS = 800;
const BOX = 72;
const C = BOX / 2;
const R = 26;

const makeStyles = (_t: Theme) => ({
  root: { alignItems: 'center' as const, gap: space.xs },
});

/** The lit part for a fraction 0…1: the right half, cut by an ellipse (the terminator). */
function moonPath(f: number): string {
  const clamped = Math.max(0, Math.min(1, f));
  const k = 1 - 2 * clamped;
  const rx = Math.abs(k) * R;
  return `M${C} ${C - R} A${R} ${R} 0 0 1 ${C} ${C + R} A${rx.toFixed(2)} ${R} 0 0 ${k > 0 ? 0 : 1} ${C} ${C - R} Z`;
}

export function moonFraction(completeDays: number): number {
  return MOON_MIN + (1 - MOON_MIN) * Math.min(1, Math.max(0, completeDays) / MOON_FULL_DAYS);
}

export function MonthMoon({ completeDays, month, size = 40 }: { completeDays: number; month: string; size?: number }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const reduced = useReduceMotion();
  const target = moonFraction(completeDays);
  const [shown, setShown] = useState(target);
  const value = useRef(new Animated.Value(target)).current;

  useEffect(() => {
    const id = value.addListener(({ value: v }) => setShown(v));
    return () => value.removeListener(id);
  }, [value]);

  useEffect(() => {
    value.stopAnimation();
    if (reduced) {
      value.setValue(target);
      return;
    }
    Animated.timing(value, { toValue: target, duration: GROW_MS, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [target, reduced, value]);

  return (
    <View style={styles.root} accessible accessibilityRole="image" accessibilityLabel={t('logMoment.moonA11y', { month })}>
      <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`}>
        <Circle cx={C} cy={C} r={R} fill={colors.muted} />
        <Path d={moonPath(shown)} fill={colors.link} />
        <Circle cx={C} cy={C} r={R} stroke={colors.border} strokeWidth={1.2} fill="none" />
      </Svg>
      <Text variant="caption" tone="muted">
        {t('logMoment.moonLabel', { month })}
      </Text>
    </View>
  );
}
