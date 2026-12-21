/**
 * «كم دقيقة فراغ في يومك؟» as a slider (owner notes on #56), in «أضف» and in the settings, mirroring the website's
 * FreeMinutesField. Built on React Native's PanResponder (no new library): a drag is pulled to the practice-core
 * `FREE_MINUTE_CHOICES` points and may stop between them; a tap on a point's number takes it; a screen reader moves it
 * one step at a time. Right to left in Arabic: the drag reads the direction from where the track's start is drawn, so
 * it always agrees with what the eye sees.
 */

import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, View, type AccessibilityActionEvent, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FREE_MINUTE_CHOICES, FREE_MINUTES_SLIDER, snapFreeMinutes } from '@thekra/practice-core';
import { space, useStyles, type Theme } from '@/theme';
import { Text } from '@/ui';

const { min, max, step } = FREE_MINUTES_SLIDER;
/** Where the thumb rests while nothing is chosen yet. */
const RESTING_MINUTES = 120;
const THUMB = 28;
const TICK_WIDTH = 40;

const ratioOf = (minutes: number) => (minutes - min) / (max - min);

function measureRail(rail: View | null, startMark: View | null, box: { x: number; width: number; startsRight: boolean }) {
  rail?.measureInWindow((x, _y, width) => {
    box.x = x;
    box.width = width;
    startMark?.measureInWindow((markX) => (box.startsRight = markX > x + width / 2));
  });
}

interface IFreeMinutesFieldProps {
  label: string;
  value: number | null;
  onChange: (minutes: number) => void;
}

export function FreeMinutesField({ label, value, onChange }: IFreeMinutesFieldProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const rail = useRef<View>(null);
  const startMark = useRef<View>(null);
  // The rail's place on the screen and which side its start is drawn on, read on layout and again at each touch (the
  // sheet may have moved since).
  const railBox = useRef({ x: 0, width: 0, startsRight: false });
  const change = useRef(onChange);
  change.current = onChange;
  const [width, setWidth] = useState(0);
  const shown = value ?? RESTING_MINUTES;
  const text = value === null ? t('habitsTab.add.freeDrag') : t('practice.duties.minutes', { count: value });

  const responder = useMemo(() => {
    const moveTo = (event: GestureResponderEvent) => {
      const { x, width: w, startsRight } = railBox.current;
      if (w <= 0) return;
      const along = Math.min(1, Math.max(0, (event.nativeEvent.pageX - x) / w));
      change.current(snapFreeMinutes(min + (startsRight ? 1 - along : along) * (max - min)));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        measureRail(rail.current, startMark.current, railBox.current);
        moveTo(event);
      },
      onPanResponderMove: moveTo,
    });
  }, []);

  function handleLayout(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
    measureRail(rail.current, startMark.current, railBox.current);
  }

  function handleAccessibilityAction(event: AccessibilityActionEvent) {
    const delta = event.nativeEvent.actionName === 'increment' ? step : -step;
    onChange(Math.min(max, Math.max(min, shown + delta)));
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text variant="heading" style={styles.label}>
          {label}
        </Text>
        <Text variant={value === null ? 'small' : 'title'} tone={value === null ? 'muted' : 'link'} accessibilityLiveRegion="polite">
          {text}
        </Text>
      </View>
      <View
        {...responder.panHandlers}
        style={styles.touch}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: shown, text }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={handleAccessibilityAction}
      >
        <View ref={rail} style={styles.rail} onLayout={handleLayout}>
          <View ref={startMark} style={styles.startMark} />
          <View style={styles.track} />
          <View style={[styles.range, value === null && styles.rangeUnset, { width: ratioOf(shown) * width }]} />
          <View style={[styles.thumb, { start: ratioOf(shown) * width - THUMB / 2 }]} />
        </View>
      </View>
      <View style={styles.ticks} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {FREE_MINUTE_CHOICES.map((choice) => (
          <Pressable key={choice} onPress={() => onChange(choice)} hitSlop={8} style={[styles.tick, { start: ratioOf(choice) * width - TICK_WIDTH / 2 }]}>
            <Text variant="small" tone={choice === value ? 'link' : 'muted'} weight={choice === value ? 'medium' : undefined} align="center">
              {String(choice)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) => ({
  wrap: { gap: space.xs },
  header: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'baseline' as const, justifyContent: 'space-between' as const, columnGap: space.md },
  label: { flexShrink: 1 },
  touch: { height: 44, justifyContent: 'center' as const, paddingHorizontal: THUMB / 2 },
  rail: { height: THUMB, justifyContent: 'center' as const },
  track: { height: 6, borderRadius: 3, backgroundColor: t.colors.muted },
  range: { position: 'absolute' as const, start: 0, height: 6, borderRadius: 3, backgroundColor: t.colors.primary },
  startMark: { position: 'absolute' as const, start: 0, width: 1, height: 1 },
  rangeUnset: { backgroundColor: t.colors.controlBorder },
  thumb: {
    position: 'absolute' as const,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 2,
    borderColor: t.colors.primary,
    backgroundColor: t.colors.background,
  },
  ticks: { height: 26, marginHorizontal: THUMB / 2 },
  tick: { position: 'absolute' as const, width: TICK_WIDTH },
});
