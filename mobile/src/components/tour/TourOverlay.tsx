/**
 * The tour's spotlight steps (practice-core `appTourSteps`): the screen dims except a ring around the step's target, and
 * a card above or under it reads «الخطوة n من N», a title, one or two lines, «السابق» / «التالي» («إنهاء» on the last)
 * and a close button. Android back and the close button end it; a tap on the dim does nothing. A step whose target is not
 * on screen is left out. The dim is one even-odd path with the target's rounded box cut out (react-native-svg, already
 * in the app). Mounted once, above every screen.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import { appTourSteps, type AppTourStep } from '@thekra/practice-core';
import { useAuthStore } from '@/lib/stores/auth-store';
import { measureTourTarget, useTourStore, type TourRect } from '@/lib/tour/tour-store';
import { GUTTER, radius, space, useStyles, useTheme, type Theme } from '@/theme';
import { Button, IconButton, Text } from '@/ui';

/** Space between the target and its ring. */
const RING_PAD = 6;
/** Space between the ring and the card. */
const CARD_GAP = 14;
const CARD_MAX_WIDTH = 400;

interface IFoundStep {
  step: AppTourStep;
  rect: TourRect;
}

const makeStyles = (t: Theme) => ({
  root: { flex: 1 },
  card: {
    position: 'absolute' as const,
    backgroundColor: t.colors.card,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: t.colors.border,
    padding: space.lg,
    gap: space.sm,
  },
  top: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
  actions: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, marginTop: space.sm },
});

/** The dim with the ring's box cut out: the outer rectangle, then the rounded hole (even-odd leaves it open). */
function dimPath(width: number, height: number, hole: TourRect, r: number): string {
  const { x, y } = hole;
  const right = x + hole.width;
  const bottom = y + hole.height;
  return [
    `M0 0H${width}V${height}H0Z`,
    `M${x + r} ${y}H${right - r}A${r} ${r} 0 0 1 ${right} ${y + r}V${bottom - r}A${r} ${r} 0 0 1 ${right - r} ${bottom}`,
    `H${x + r}A${r} ${r} 0 0 1 ${x} ${bottom - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`,
  ].join('');
}

/** The steps whose target is on screen now, in order, with where each one is. */
async function findSteps(signedIn: boolean, screen: { width: number; height: number }): Promise<IFoundStep[]> {
  const found: IFoundStep[] = [];
  for (const step of appTourSteps({ signedIn })) {
    const rect = await measureTourTarget(step, screen);
    if (rect) found.push({ step, rect });
  }
  return found;
}

export function TourOverlay() {
  const isRunning = useTourStore((s) => s.isRunning);
  if (!isRunning) return null;
  return <TourSteps />;
}

function TourSteps() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  const end = useTourStore((s) => s.end);
  const signedIn = useAuthStore((s) => s.user !== null);
  const [screen, setScreen] = useState<{ width: number; height: number } | null>(null);
  const [steps, setSteps] = useState<IFoundStep[] | null>(null);
  const [index, setIndex] = useState(0);
  const [isReducedMotion, setIsReducedMotion] = useState(false);
  const titleRef = useRef<View>(null);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then(setIsReducedMotion);
  }, []);

  useEffect(() => {
    if (!screen) return;
    let isCancelled = false;
    void findSteps(signedIn, screen).then((found) => {
      if (isCancelled) return;
      if (found.length === 0) end();
      else setSteps(found);
    });
    return () => {
      isCancelled = true;
    };
  }, [screen, signedIn, end]);

  const current = steps?.[index];
  useEffect(() => {
    if (!current) return;
    if (Platform.OS !== 'web' && titleRef.current) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
  }, [current]);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setScreen((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);
  const handleBack = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);
  const total = steps?.length ?? 0;
  const handleNext = useCallback(() => {
    if (index >= total - 1) end();
    else setIndex(index + 1);
  }, [index, total, end]);

  const isLast = index === total - 1;
  const ring = current ? { x: current.rect.x - RING_PAD, y: current.rect.y - RING_PAD, width: current.rect.width + RING_PAD * 2, height: current.rect.height + RING_PAD * 2 } : null;
  const ringRadius = ring ? Math.min(radius.panel, ring.height / 2) : 0;
  const cardWidth = screen ? Math.min(CARD_MAX_WIDTH, screen.width - GUTTER * 2) : 0;
  const isTargetLow = ring && screen ? ring.y + ring.height / 2 > screen.height / 2 : false;
  const cardPlace =
    ring && screen
      ? {
          width: cardWidth,
          left: (screen.width - cardWidth) / 2,
          ...(isTargetLow ? { bottom: screen.height - ring.y + CARD_GAP } : { top: ring.y + ring.height + CARD_GAP }),
        }
      : null;
  /** The doors and «لحظة مجاهدة» read the same for everyone (the moment is a member's only); the others differ. */
  const bodyKey = current?.step === 'doors' || current?.step === 'moment' ? 'body' : signedIn ? 'member' : 'guest';
  const body = current ? t(`tour.steps.${current.step}.${bodyKey}`) : '';

  return (
    <Modal visible transparent animationType={isReducedMotion ? 'none' : 'fade'} statusBarTranslucent navigationBarTranslucent onRequestClose={end}>
      <View style={styles.root} onLayout={handleLayout} accessibilityViewIsModal importantForAccessibility="yes">
        {screen && ring ? (
          <View style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <Svg width={screen.width} height={screen.height}>
              <Path d={dimPath(screen.width, screen.height, ring, ringRadius)} fill={theme.colors.overlay} fillRule="evenodd" />
              <Rect x={ring.x} y={ring.y} width={ring.width} height={ring.height} rx={ringRadius} fill="none" stroke={theme.colors.ring} strokeWidth={2} />
            </Svg>
          </View>
        ) : null}
        {current && cardPlace ? (
          <View style={[styles.card, cardPlace]}>
            <View style={styles.top}>
              <Text variant="small" tone="muted">
                {t('tour.stepOf', { n: index + 1, total })}
              </Text>
              <IconButton icon={X} label={t('tour.close')} onPress={end} />
            </View>
            <View ref={titleRef} accessible accessibilityRole="header">
              <Text variant="heading">{t(`tour.steps.${current.step}.title`)}</Text>
            </View>
            <Text variant="body">{body}</Text>
            <View style={styles.actions}>
              {index > 0 ? <Button label={t('tour.back')} variant="outline" onPress={handleBack} /> : <View />}
              <Button label={isLast ? t('tour.done') : t('tour.next')} onPress={handleNext} />
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
