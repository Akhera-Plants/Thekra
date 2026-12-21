/**
 * «دائرة تكتمل مع يومك»: a small manuscript shamsa for today's habits. One long pointed ray per habit, drawn like a pen stroke
 * (320 ms) over its faint outline as each is ticked, filling from the top; when the last one is ticked the short rays, the double ring
 * and the centre close it (about 900 ms). It is never saved: each day starts a new one. With «تقليل الحركة» the parts
 * only fade in.
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useTheme } from '@/theme';
import { useReduceMotion } from './use-reduce-motion';

const BOX = 72;
const C = BOX / 2;
/** A little over a long ray's outline, so the dash hides it whole. */
const RAY_LENGTH = 46;
const SHORT_LENGTH = 9;
const OUTER_R = 33;
const INNER_R = 30.5;
const RAY_MS = 320;
const CLOSE_MS = 900;
const FADE_MS = 150;
const PEN = Easing.bezier(0.65, 0, 0.35, 1);

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function point(r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

function rayPath(deg: number, half: number): string {
  const [x0, y0] = point(9, deg);
  const [xa, ya] = point(17, deg - half);
  const [xt, yt] = point(28, deg);
  const [xb, yb] = point(17, deg + half);
  return `M${x0} ${y0} Q${xa} ${ya} ${xt} ${yt} Q${xb} ${yb} ${x0} ${y0}`;
}

/** A full circle drawn clockwise from the top, so a ring closes the way the rays fill. */
function ringPath(r: number): string {
  return `M${C} ${C - r} A${r} ${r} 0 1 1 ${C - 0.01} ${C - r}`;
}

/** One long ray: drawn when shown, cleared at once when its habit is unticked. */
function Ray({ d, shown, color, reduced }: { d: string; shown: boolean; color: string; reduced: boolean }) {
  const value = useRef(new Animated.Value(shown ? 1 : 0)).current;
  const wasShown = useRef(shown);
  useEffect(() => {
    if (wasShown.current === shown) return;
    wasShown.current = shown;
    value.stopAnimation();
    if (!shown) {
      value.setValue(0);
      return;
    }
    Animated.timing(value, { toValue: 1, duration: reduced ? FADE_MS : RAY_MS, easing: PEN, useNativeDriver: false }).start();
  }, [shown, reduced, value]);
  const dashOffset = reduced ? 0 : value.interpolate({ inputRange: [0, 1], outputRange: [RAY_LENGTH, 0] });
  return (
    <AnimatedPath
      d={d}
      stroke={color}
      strokeWidth={1.6}
      strokeLinejoin="round"
      fill="none"
      strokeDasharray={`${RAY_LENGTH} ${RAY_LENGTH}`}
      strokeDashoffset={dashOffset}
      opacity={reduced ? value : 1}
    />
  );
}

export interface DayShamsaProps {
  /** Today's habits (one long ray each). */
  total: number;
  /** Those ticked; the shamsa closes when all are. */
  done: number;
  size?: number;
}

export function DayShamsa({ total, done, size = 64 }: DayShamsaProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reduced = useReduceMotion();
  const closed = total > 0 && done >= total;
  const close = useRef(new Animated.Value(closed ? 1 : 0)).current;
  const wasClosed = useRef(closed);

  useEffect(() => {
    if (wasClosed.current === closed) return;
    wasClosed.current = closed;
    close.stopAnimation();
    if (!closed) {
      close.setValue(0);
      return;
    }
    Animated.timing(close, {
      toValue: 1,
      duration: reduced ? FADE_MS : CLOSE_MS,
      delay: reduced ? 0 : RAY_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [closed, reduced, close]);

  const geometry = useMemo(() => {
    const n = Math.max(1, total);
    const half = Math.min(13, (360 / n) * 0.28);
    return Array.from({ length: n }, (_, k) => {
      const deg = -90 + (k * 360) / n;
      const mid = deg + 180 / n;
      const [x1, y1] = point(13, mid);
      const [x2, y2] = point(21, mid);
      return { key: k, ray: rayPath(deg, half), short: { x1, y1, x2, y2 } };
    });
  }, [total]);

  if (total === 0) return null;
  const ink = colors.link;
  const shortOffset = reduced ? 0 : close.interpolate({ inputRange: [0, 0.4], outputRange: [SHORT_LENGTH, 0], extrapolate: 'clamp' });
  const ring = (r: number, from: number) => {
    const length = 2 * Math.PI * r;
    return reduced ? 0 : close.interpolate({ inputRange: [from, from + 0.6], outputRange: [length, 0], extrapolate: 'clamp' });
  };
  const fadeParts = reduced ? close : 1;
  const centre = close.interpolate({ inputRange: [0.7, 1], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t('logMoment.shamsaLabel', { done: Math.min(done, total), total })}>
      <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`}>
        {[OUTER_R, INNER_R].map((r, i) => (
          <AnimatedPath
            key={r}
            d={ringPath(r)}
            stroke={ink}
            strokeWidth={1.2}
            fill="none"
            strokeDasharray={`${2 * Math.PI * r} ${2 * Math.PI * r}`}
            strokeDashoffset={ring(r, 0.25 + i * 0.1)}
            opacity={fadeParts}
          />
        ))}
        {geometry.map((g) => (
          <AnimatedLine
            key={`s${g.key}`}
            {...g.short}
            stroke={ink}
            strokeWidth={1.2}
            strokeLinecap="round"
            strokeDasharray={`${SHORT_LENGTH} ${SHORT_LENGTH}`}
            strokeDashoffset={shortOffset}
            opacity={fadeParts}
          />
        ))}
        {geometry.map((g) => (
          <Path key={`g${g.key}`} d={g.ray} stroke={colors.mutedForeground} strokeOpacity={0.35} strokeWidth={1.2} strokeLinejoin="round" fill="none" />
        ))}
        {geometry.map((g) => (
          <Ray key={`r${g.key}`} d={g.ray} shown={g.key < done} color={ink} reduced={reduced} />
        ))}
        <Circle cx={C} cy={C} r={5} stroke={colors.border} strokeWidth={1.2} fill="none" />
        <AnimatedCircle cx={C} cy={C} r={5} fill={ink} opacity={centre} />
      </Svg>
    </View>
  );
}
