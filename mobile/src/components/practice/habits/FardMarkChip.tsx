/**
 * One status of one prayer in «الفرائض» (2026-12): «أول وقتها», «في وقتها» or «قضاء»; the same look as the site's
 * FardMarkButton. Marking a prayer within its time is acknowledged on the chip itself, never over the screen:
 * - «أول وقتها»: the chip fills, the check grows, the chip lifts, five short rays spread from it outward (away from the label, mirrored in Arabic) and a
 *   ring widens round the chip (≈0.7 s);
 * - «في وقتها»: the check grows and the label settles (≈0.25 s);
 * - «قضاء»: nothing moves (no praise and no blame).
 * With Reduce Motion on nothing moves: the chosen state alone (filled for «أول وقتها») tells them apart. No sound; the
 * haptic belongs to the tap (FardSection). `celebrateTap` counts the taps on this prayer's row; a new count replays it.
 */

import React, { useEffect, useMemo } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, View } from 'react-native';
import { Check } from 'lucide-react-native';
import type { FardStatus } from '@thekra/practice-core';
import { radius, space, useStyles, useTheme, type Theme } from '@/theme';
import { Icon, MIN_TARGET, Text } from '@/ui';

interface IFardMarkChipProps {
  status: FardStatus;
  label: string;
  selected: boolean;
  celebrateTap: number | null;
  onPress: (status: FardStatus) => void;
}

// Up, then round the side away from the label, down: the side is left in English and right in Arabic.
const RAY_ANGLES_LTR = ['0deg', '-45deg', '-90deg', '-135deg', '180deg'] as const;
const RAY_ANGLES_RTL = ['0deg', '45deg', '90deg', '135deg', '180deg'] as const;
const CHECK_SIZE = 14;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

const makeStyles = (t: Theme) => ({
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    minHeight: MIN_TARGET,
    paddingHorizontal: space.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: t.colors.controlBorder,
    backgroundColor: t.colors.card,
  },
  early: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  onTime: { backgroundColor: t.colors.primarySoft, borderColor: t.colors.link },
  qada: { backgroundColor: t.colors.card, borderColor: t.colors.foreground },
  content: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  check: { width: CHECK_SIZE, height: CHECK_SIZE, alignItems: 'center' as const, justifyContent: 'center' as const },
  ray: {
    position: 'absolute' as const,
    top: CHECK_SIZE / 2 - 3,
    left: CHECK_SIZE / 2 - 1,
    width: 2,
    height: 6,
    borderRadius: 1,
    backgroundColor: t.colors.primaryForeground,
  },
  ring: {
    position: 'absolute' as const,
    top: -1,
    bottom: -1,
    left: -1,
    right: -1,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: t.colors.ring,
  },
});

export function FardMarkChip({ status, label, selected, celebrateTap, onPress }: IFardMarkChipProps) {
  const styles = useStyles(makeStyles);
  const { colors, rtl } = useTheme();
  // 0 → 1 over the whole moment; the check, the rays, the ring and the label read their own part of it.
  const progress = useMemo(() => new Animated.Value(1), []);
  const celebrating = selected && celebrateTap !== null && status !== 'qada';
  const isEarly = status === 'early';

  useEffect(() => {
    if (!celebrating) return;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled || reduced) return;
        progress.setValue(0);
        Animated.timing(progress, { toValue: 1, duration: isEarly ? 700 : 260, easing: EASE_OUT, useNativeDriver: true }).start();
      });
    return () => {
      cancelled = true;
    };
  }, [celebrating, celebrateTap, isEarly, progress]);

  const checkScale = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.3, 1.12, 1], extrapolate: 'clamp' });
  const labelScale = isEarly
    ? progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.92, 1.04, 1], extrapolate: 'clamp' })
    : progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] });
  const rayOpacity = progress.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 0] });
  const rayTravel = progress.interpolate({ inputRange: [0, 1], outputRange: [-8, -16] });
  const rayLength = progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  const ringOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] });
  const ringScaleX = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const ringScaleY = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] });
  const ink: 'default' | 'link' | 'inverse' = !selected ? 'default' : isEarly ? 'inverse' : status === 'onTime' ? 'link' : 'default';

  return (
    <Pressable
      onPress={() => onPress(status)}
      hitSlop={4}
      android_ripple={{ color: colors.accent }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.chip, selected && styles[status], pressed && { opacity: 0.75 }]}
    >
      {celebrating && isEarly ? (
        <Animated.View pointerEvents="none" style={[styles.ring, { opacity: ringOpacity, transform: [{ scaleX: ringScaleX }, { scaleY: ringScaleY }] }]} />
      ) : null}
      <Animated.View style={[styles.content, { transform: [{ scale: labelScale }] }]}>
        {selected ? (
          <View style={styles.check}>
            <Animated.View style={{ transform: [{ scale: celebrating ? checkScale : 1 }] }}>
              <Icon icon={Check} size={CHECK_SIZE} tone={ink} strokeWidth={2.4} />
            </Animated.View>
            {celebrating && isEarly
              ? (rtl ? RAY_ANGLES_RTL : RAY_ANGLES_LTR).map((angle) => (
                  <Animated.View
                    key={angle}
                    pointerEvents="none"
                    style={[styles.ray, { opacity: rayOpacity, transform: [{ rotate: angle }, { translateY: rayTravel }, { scaleY: rayLength }] }]}
                  />
                ))
              : null}
          </View>
        ) : null}
        <Text variant="small" weight={selected ? 'medium' : 'regular'} tone={ink} numberOfLines={1}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}
