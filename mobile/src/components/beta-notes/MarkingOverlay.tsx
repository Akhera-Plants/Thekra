/**
 * Marking mode of the «ملاحظة» button: the whole screen takes taps (the app under it does not react), each tap drops
 * a numbered mark, and the bar at the bottom writes the note or cancels. While the screenshot is taken the bar hides,
 * so the picture shows the screen and the marks only.
 */
import React from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { BetaNotePoint } from '@/lib/types/beta-notes';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Button, Text } from '@/ui';

const MARK_SIZE = 28;

const makeStyles = (t: Theme) => ({
  mark: {
    position: 'absolute' as const,
    width: MARK_SIZE,
    height: MARK_SIZE,
    marginStart: -MARK_SIZE / 2,
    marginTop: -MARK_SIZE / 2,
    borderRadius: radius.full,
    backgroundColor: t.colors.primary,
    borderWidth: 2,
    borderColor: t.colors.primaryForeground,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  bar: {
    position: 'absolute' as const,
    start: space.md,
    end: space.md,
    padding: space.md,
    gap: space.sm,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.card,
  },
  actions: { flexDirection: 'row' as const, gap: space.sm },
});

export function MarkingOverlay({
  points,
  screen,
  isCapturing,
  onMark,
  onWrite,
  onCancel,
}: {
  points: BetaNotePoint[];
  screen: { width: number; height: number };
  isCapturing: boolean;
  onMark: (point: BetaNotePoint) => void;
  onWrite: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const insets = useSafeAreaInsets();

  function handlePress(event: GestureResponderEvent) {
    const { pageX, pageY } = event.nativeEvent;
    onMark({ x: Math.min(1, Math.max(0, pageX / screen.width)), y: Math.min(1, Math.max(0, pageY / screen.height)) });
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={StyleSheet.absoluteFill} onPress={handlePress} accessibilityRole="button" accessibilityLabel={t('betaNotes.markArea')} />
      {points.map((point, index) => (
        <View
          key={`${point.x}-${point.y}`}
          pointerEvents="none"
          style={[styles.mark, { left: point.x * screen.width, top: point.y * screen.height }]}
        >
          <Text variant="caption" weight="semibold" tone="inverse">
            {String(index + 1)}
          </Text>
        </View>
      ))}
      {isCapturing ? null : (
        <View style={[styles.bar, { bottom: insets.bottom + space.md }]}>
          <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
            {points.length > 0 ? t('betaNotes.markedCount', { count: points.length }) : t('betaNotes.markHint')}
          </Text>
          <View style={styles.actions}>
            <Button label={t('betaNotes.write')} onPress={onWrite} disabled={points.length === 0} block style={{ flex: 1 }} />
            <Button label={t('betaNotes.cancel')} variant="ghost" onPress={onCancel} />
          </View>
        </View>
      )}
    </View>
  );
}
