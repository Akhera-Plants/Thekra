/**
 * «علامة بالقلم»: the inside of a round check when it is ticked. The disc fades in (160 ms) and the tick is drawn in one
 * stroke (260 ms), with no bounce; an untick clears at once. With «تقليل الحركة» both only fade in.
 */

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme';
import { useReduceMotion } from './use-reduce-motion';

const TICK_PATH = 'M9 15.5l4 4 8-9';
/** A little over the tick's length (5.7 + 12.0), so the dash hides it whole. */
const TICK_LENGTH = 18;
const DISC_MS = 160;
const TICK_MS = 260;
const TICK_DELAY_MS = 60;
const FADE_MS = 120;
const PEN = Easing.bezier(0.65, 0, 0.35, 1);

const AnimatedPath = Animated.createAnimatedComponent(Path);

export function InkTick({ checked }: { checked: boolean }) {
  const { colors } = useTheme();
  const reduced = useReduceMotion();
  const disc = useRef(new Animated.Value(checked ? 1 : 0)).current;
  const stroke = useRef(new Animated.Value(checked ? 1 : 0)).current;
  const wasChecked = useRef(checked);

  useEffect(() => {
    const was = wasChecked.current;
    wasChecked.current = checked;
    if (checked === was) return;
    disc.stopAnimation();
    stroke.stopAnimation();
    if (!checked) {
      disc.setValue(0);
      stroke.setValue(0);
      return;
    }
    if (reduced) {
      stroke.setValue(1);
      Animated.timing(disc, { toValue: 1, duration: FADE_MS, useNativeDriver: false }).start();
      return;
    }
    Animated.parallel([
      Animated.timing(disc, { toValue: 1, duration: DISC_MS, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.timing(stroke, { toValue: 1, duration: TICK_MS, delay: TICK_DELAY_MS, easing: PEN, useNativeDriver: false }),
    ]).start();
  }, [checked, reduced, disc, stroke]);

  const scale = disc.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });
  const dashOffset = stroke.interpolate({ inputRange: [0, 1], outputRange: [TICK_LENGTH, 0] });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.primary, opacity: disc, transform: [{ scale }] }]}>
      <Svg width="100%" height="100%" viewBox="0 0 30 30">
        <AnimatedPath
          d={TICK_PATH}
          stroke={colors.primaryForeground}
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          strokeDasharray={`${TICK_LENGTH} ${TICK_LENGTH}`}
          strokeDashoffset={dashOffset}
        />
      </Svg>
    </Animated.View>
  );
}
