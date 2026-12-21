/**
 * One status of one prayer in «الفرائض» (2026-12): «أول وقتها», «في وقتها» or «قضاء»; the same look as the site's
 * FardMarkButton. Marking a prayer within its time is acknowledged on the chip itself:
 * - «في وقتها»: the check grows, the chip lifts, five short rays spread from it outward (away from the label, mirrored
 *   in Arabic) and a ring widens round the chip (≈0.7 s);
 * - «أول وقتها» (owner, 2026-12-19: more than what is asked, so a bigger moment): light fills the chip from the check,
 *   seven longer rays leave it and two rings widen one after the other (≈1.1 s); the row answers too (FardSection);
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
const RAY_DEGREES = { onTime: [0, 45, 90, 135, 180], early: [0, 30, 60, 90, 120, 150, 180] } as const;
const DURATION = { onTime: 700, early: 1100 } as const;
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
    backgroundColor: t.colors.link,
  },
  earlyRay: { top: CHECK_SIZE / 2 - 4.5, height: 9, backgroundColor: t.colors.primary },
  flashClip: {
    position: 'absolute' as const,
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: radius.full,
    overflow: 'hidden' as const,
  },
  // On the check: it sits at the chip's start edge (padding + half the check − half the flash).
  flash: {
    position: 'absolute' as const,
    top: '50%' as const,
    marginTop: -12,
    start: space.md + CHECK_SIZE / 2 - 12,
    width: 24,
    height: 24,
    borderRadius: 12,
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
  const kind = isEarly ? 'early' : 'onTime';

  useEffect(() => {
    if (!celebrating) return;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled || reduced) return;
        progress.setValue(0);
        Animated.timing(progress, { toValue: 1, duration: DURATION[kind], easing: EASE_OUT, useNativeDriver: true }).start();
      });
    return () => {
      cancelled = true;
    };
  }, [celebrating, celebrateTap, kind, progress]);

  // «أول وقتها» runs longer (1.1 s), so its parts end earlier on the 0 → 1 line to keep the same pace as «في وقتها».
  const checkScale = progress.interpolate({ inputRange: isEarly ? [0, 0.22, 0.6] : [0, 0.35, 1], outputRange: [0.3, 1.12, 1], extrapolate: 'clamp' });
  const labelScale = isEarly
    ? progress.interpolate({ inputRange: [0, 0.25, 0.55], outputRange: [0.85, 1.08, 1], extrapolate: 'clamp' })
    : progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.92, 1.04, 1], extrapolate: 'clamp' });
  const rayOpacity = progress.interpolate({ inputRange: isEarly ? [0, 0.2, 0.85] : [0, 0.3, 1], outputRange: [0, 1, 0], extrapolate: 'clamp' });
  const rayTravel = progress.interpolate({ inputRange: isEarly ? [0, 0.85] : [0, 1], outputRange: isEarly ? [-10, -27] : [-8, -16], extrapolate: 'clamp' });
  const rayLength = progress.interpolate({ inputRange: [0, 0.6], outputRange: [0.4, 1], extrapolate: 'clamp' });
  const ringOpacity = progress.interpolate({ inputRange: isEarly ? [0, 0.7] : [0, 1], outputRange: [0.8, 0], extrapolate: 'clamp' });
  const ringScaleX = progress.interpolate({ inputRange: isEarly ? [0, 0.7] : [0, 1], outputRange: [1, 1.18], extrapolate: 'clamp' });
  const ringScaleY = progress.interpolate({ inputRange: isEarly ? [0, 0.7] : [0, 1], outputRange: [1, 1.45], extrapolate: 'clamp' });
  const ring2Opacity = progress.interpolate({ inputRange: [0, 0.15, 0.25, 1], outputRange: [0, 0, 0.6, 0] });
  const ring2ScaleX = progress.interpolate({ inputRange: [0.15, 1], outputRange: [1, 1.32], extrapolate: 'clamp' });
  const ring2ScaleY = progress.interpolate({ inputRange: [0.15, 1], outputRange: [1, 1.9], extrapolate: 'clamp' });
  const flashOpacity = progress.interpolate({ inputRange: [0, 0.5], outputRange: [0.55, 0], extrapolate: 'clamp' });
  const flashScale = progress.interpolate({ inputRange: [0, 0.5], outputRange: [0.2, 9], extrapolate: 'clamp' });
  const rayAngles = RAY_DEGREES[kind].map((d) => `${rtl ? d : -d}deg`);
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
        <View pointerEvents="none" style={styles.flashClip}>
          <Animated.View style={[styles.flash, { opacity: flashOpacity, transform: [{ scale: flashScale }] }]} />
        </View>
      ) : null}
      {celebrating ? (
        <Animated.View pointerEvents="none" style={[styles.ring, { opacity: ringOpacity, transform: [{ scaleX: ringScaleX }, { scaleY: ringScaleY }] }]} />
      ) : null}
      {celebrating && isEarly ? (
        <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: colors.primary, opacity: ring2Opacity, transform: [{ scaleX: ring2ScaleX }, { scaleY: ring2ScaleY }] }]} />
      ) : null}
      <Animated.View style={[styles.content, { transform: [{ scale: labelScale }] }]}>
        {selected ? (
          <View style={styles.check}>
            <Animated.View style={{ transform: [{ scale: celebrating ? checkScale : 1 }] }}>
              <Icon icon={Check} size={CHECK_SIZE} tone={ink} strokeWidth={2.4} />
            </Animated.View>
            {celebrating
              ? rayAngles.map((angle) => (
                  <Animated.View
                    key={angle}
                    pointerEvents="none"
                    style={[styles.ray, isEarly && styles.earlyRay, { opacity: rayOpacity, transform: [{ rotate: angle }, { translateY: rayTravel }, { scaleY: rayLength }] }]}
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
