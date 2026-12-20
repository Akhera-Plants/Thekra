/**
 * «وصلٌ بعد انقطاع»: under a habit ticked after two or more asked days without it (practice-core `returnAfterGap`), the
 * last seven days as dots and a thin thread drawn (700 ms) from the last day with a log over the absent days to today,
 * which then fills. The absent days keep their plain look: no count, no red, no «فاتك». Then one line and a quiet link
 * to lighten the habit. With «تقليل الحركة» the thread and the line only fade in.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, I18nManager, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Svg, { Path } from 'react-native-svg';
import { addDays, type LocalDate } from '@thekra/practice-core';
import { space, useStyles, useTheme, type Theme } from '@/theme';
import { Button, Text } from '@/ui';
import { useReduceMotion } from './use-reduce-motion';

const DAYS = 7;
const DOT = 12;
const LIFT = 14;
const THREAD_MS = 700;
const FADE_MS = 150;
/** Long enough for any arc across a phone-wide row of seven days. */
const THREAD_LENGTH = 900;
const PEN = Easing.bezier(0.65, 0, 0.35, 1);

const AnimatedPath = Animated.createAnimatedComponent(Path);

const makeStyles = (t: Theme) => ({
  root: { gap: space.xs, marginTop: space.xs },
  week: { flexDirection: 'row' as const, paddingTop: LIFT + 4 },
  day: { flex: 1, alignItems: 'center' as const, gap: 4 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 1.5, borderColor: t.colors.border, backgroundColor: t.colors.background },
  dotDone: { borderColor: t.colors.link, backgroundColor: t.colors.link },
  num: { fontVariant: ['tabular-nums' as const] },
  thread: { position: 'absolute' as const, top: 0, left: 0 },
  line: { gap: 2 },
});

export interface WaslLineProps {
  /** The habit, for «تريد أن تخفّفها حتى تثبت؟»; absent on the trial's examples. */
  planId?: string;
  today: LocalDate;
  /** The last day with a log before the return. */
  from: LocalDate;
  /** Days with a log (the plan's log keys with an amount). */
  logged: ReadonlySet<LocalDate>;
}

export function WaslLine({ planId, today, from, logged }: WaslLineProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const reduced = useReduceMotion();
  const [width, setWidth] = useState(0);
  const [isTied, setIsTied] = useState(false);
  const thread = useRef(new Animated.Value(0)).current;
  const words = useRef(new Animated.Value(0)).current;
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(today, i - (DAYS - 1))), [today]);
  const fromIndex = Math.max(0, days.indexOf(from));

  useEffect(() => {
    if (width === 0) return;
    setIsTied(false);
    thread.setValue(0);
    words.setValue(0);
    Animated.sequence([
      Animated.timing(thread, { toValue: 1, duration: reduced ? FADE_MS : THREAD_MS, easing: PEN, useNativeDriver: false }),
      Animated.timing(words, { toValue: 1, duration: 300, useNativeDriver: false }),
    ]).start();
    const tie = setTimeout(() => setIsTied(true), reduced ? FADE_MS : THREAD_MS - 50);
    return () => clearTimeout(tie);
  }, [width, from, today, reduced, thread, words]);

  const x = (i: number) => {
    const center = ((i + 0.5) * width) / DAYS;
    return I18nManager.isRTL ? width - center : center;
  };
  const y = LIFT + 4 + DOT / 2;
  const x1 = x(fromIndex);
  const x2 = x(DAYS - 1);
  const d = `M${x1} ${y} C${x1} ${y - LIFT} ${x2} ${y - LIFT} ${x2} ${y}`;
  const dashOffset = reduced ? 0 : thread.interpolate({ inputRange: [0, 1], outputRange: [THREAD_LENGTH, 0] });

  return (
    <View style={styles.root}>
      <View accessible accessibilityLabel={t('logMoment.waslDays')} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Svg width={width} height={LIFT + 4 + DOT + 2} style={styles.thread} pointerEvents="none">
            <AnimatedPath
              d={d}
              stroke={colors.link}
              strokeWidth={1.6}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${THREAD_LENGTH} ${THREAD_LENGTH}`}
              strokeDashoffset={dashOffset}
              opacity={reduced ? thread : 1}
            />
          </Svg>
        ) : null}
        <View style={styles.week}>
          {days.map((day) => {
            const isToday = day === today;
            const isDone = isToday ? isTied : logged.has(day);
            return (
              <View key={day} style={styles.day}>
                <View style={[styles.dot, isDone && styles.dotDone]} />
                <Text variant="caption" tone="muted" style={styles.num}>
                  {String(Number(day.slice(8, 10)))}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
      <Animated.View style={[styles.line, { opacity: words }]} accessibilityLiveRegion="polite">
        <Text variant="body" weight="medium" tone="link">
          {t('logMoment.waslLine')}
        </Text>
        {planId ? <Button label={t('logMoment.waslLighten')} onPress={() => router.push(`/practice/plan/${planId}`)} variant="ghost" size="sm" /> : null}
      </Animated.View>
    </View>
  );
}
