/**
 * «جولة عاداتي» (practice-core `HABITS_TOUR_STEPS`) over «عاداتي › الكل»: the screen dims to about 70% except a rounded
 * ring around the step's element, and a card above or under it reads «٢ من ٦», a title, one or two lines, «تخطَّ»,
 * «السابق» and «التالي» («إنهاء» on the last). The page scrolls to an element below the fold first. Android back skips,
 * and on the web Escape skips and the arrow keys move between steps; a tap on the dim does nothing. A step whose element
 * is not drawn (no habit yet) is left out. The dim is one even-odd path with the ring's rounded box cut out
 * (react-native-svg, already in the app).
 */

import React, { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { AccessibilityInfo, I18nManager, Modal, Platform, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { HABITS_TOUR_STEPS, type HabitsTourStep } from '@thekra/practice-core';
import { measureTourTarget, useTourStore, type TourRect } from '@/lib/tour/tour-store';
import { GUTTER, radius, space, useStyles, type Theme } from '@/theme';
import { Button, Text } from '@/ui';

/** The coach marks' dim and ring: darker than a dialog's overlay, the same in both themes (as on the website). */
const DIM = 'rgba(8, 14, 12, 0.7)';
const RING = 'rgba(255, 255, 255, 0.9)';
/** Space between the element and its ring. */
const RING_PAD = 6;
/** Space between the ring and the card. */
const CARD_GAP = 14;
const CARD_MAX_WIDTH = 400;
/** Room the card needs under or over its element. */
const CARD_ROOM = 240;
/** Where a scrolled-to element's top lands, from the screen's top. */
const SCROLL_TOP_GAP = 72;
/** How long the page takes to scroll to an element (none where motion is reduced), before it is measured again. */
const SCROLL_SETTLE_MS = 380;
const SCROLL_SETTLE_REDUCED_MS = 60;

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
  actions: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, marginTop: space.sm },
  forward: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, marginStart: 'auto' as const },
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

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface IHabitsTourProps {
  /** The page under the tour: it scrolls to each step's element. */
  scrollRef: RefObject<ScrollView | null>;
}

/** Reads the device's mark, starts the tour the first time «الكل» shows, and draws it while it runs. */
export function HabitsTour({ scrollRef }: IHabitsTourProps) {
  const isSeen = useTourStore((s) => s.isSeen);
  const isRunning = useTourStore((s) => s.isRunning);
  const hydrate = useTourStore((s) => s.hydrate);
  const start = useTourStore((s) => s.start);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (isSeen !== false) return;
    // The page's rows arrive with the device store: let them settle before measuring.
    const timer = setTimeout(start, 500);
    return () => clearTimeout(timer);
  }, [isSeen, start]);

  return isRunning ? <TourSteps scrollRef={scrollRef} /> : null;
}

/** Scrolls by `offset.current` bookkeeping (the modal blocks the reader's own scrolling) and returns the element's rect. */
async function bringIntoView(step: HabitsTourStep, screenHeight: number, scrollRef: RefObject<ScrollView | null>, offset: { current: number }, isReducedMotion: boolean) {
  const rect = await measureTourTarget(step);
  if (!rect) return null;
  if (rect.y >= SCROLL_TOP_GAP && rect.y + rect.height + CARD_ROOM <= screenHeight) return rect;
  const wanted = Math.max(0, offset.current + rect.y - SCROLL_TOP_GAP);
  scrollRef.current?.scrollTo({ y: wanted, animated: !isReducedMotion });
  await wait(isReducedMotion ? SCROLL_SETTLE_REDUCED_MS : SCROLL_SETTLE_MS);
  const moved = await measureTourTarget(step);
  if (!moved) return null;
  // The page stops at its end: the element moved by what the page really scrolled.
  offset.current += rect.y - moved.y;
  return moved;
}

function TourSteps({ scrollRef }: IHabitsTourProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const end = useTourStore((s) => s.end);
  const [screen, setScreen] = useState<{ width: number; height: number } | null>(null);
  const [steps, setSteps] = useState<HabitsTourStep[] | null>(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<TourRect | null>(null);
  const [isReducedMotion, setIsReducedMotion] = useState(false);
  const offset = useRef(0);
  const titleRef = useRef<View>(null);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then(setIsReducedMotion);
  }, []);

  // From the page's top: a replay may start from its end.
  useEffect(() => {
    let isCancelled = false;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    offset.current = 0;
    void wait(SCROLL_SETTLE_REDUCED_MS).then(async () => {
      const found: HabitsTourStep[] = [];
      for (const step of HABITS_TOUR_STEPS) if (await measureTourTarget(step)) found.push(step);
      if (isCancelled) return;
      if (found.length === 0) end();
      else setSteps(found);
    });
    return () => {
      isCancelled = true;
    };
  }, [scrollRef, end]);

  const step = steps?.[index];
  const screenHeight = screen?.height;
  useEffect(() => {
    if (!step || !screenHeight) return;
    let isCancelled = false;
    setRect(null);
    void bringIntoView(step, screenHeight, scrollRef, offset, isReducedMotion).then((found) => {
      if (isCancelled) return;
      setRect(found);
      if (Platform.OS !== 'web' && titleRef.current) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
    });
    return () => {
      isCancelled = true;
    };
  }, [step, screenHeight, scrollRef, isReducedMotion]);

  const total = steps?.length ?? 0;
  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setScreen((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);
  const handleBack = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);
  const handleNext = useCallback(() => {
    if (index >= total - 1) end();
    else setIndex(index + 1);
  }, [index, total, end]);

  // A keyboard on the web: Escape skips, and the arrow that points along the reading direction moves on.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') end();
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const isForward = (event.key === 'ArrowLeft') === I18nManager.isRTL;
        if (isForward) handleNext();
        else handleBack();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [end, handleNext, handleBack]);

  const isLast = index === total - 1;
  const ring = rect ? { x: rect.x - RING_PAD, y: rect.y - RING_PAD, width: rect.width + RING_PAD * 2, height: rect.height + RING_PAD * 2 } : null;
  const ringRadius = ring ? Math.min(radius.panel, ring.height / 2) : 0;
  const cardWidth = screen ? Math.min(CARD_MAX_WIDTH, screen.width - GUTTER * 2) : 0;
  const isTargetLow = ring && screen ? ring.y + ring.height + CARD_GAP + CARD_ROOM > screen.height : false;
  const cardPlace =
    ring && screen
      ? {
          width: cardWidth,
          left: (screen.width - cardWidth) / 2,
          ...(isTargetLow ? { bottom: screen.height - ring.y + CARD_GAP } : { top: ring.y + ring.height + CARD_GAP }),
        }
      : null;

  return (
    <Modal visible transparent animationType={isReducedMotion ? 'none' : 'fade'} statusBarTranslucent navigationBarTranslucent onRequestClose={end}>
      <View style={styles.root} onLayout={handleLayout} accessibilityViewIsModal importantForAccessibility="yes">
        {screen ? (
          <View style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <Svg width={screen.width} height={screen.height}>
              {ring ? (
                <>
                  <Path d={dimPath(screen.width, screen.height, ring, ringRadius)} fill={DIM} fillRule="evenodd" />
                  <Rect x={ring.x} y={ring.y} width={ring.width} height={ring.height} rx={ringRadius} fill="none" stroke={RING} strokeWidth={2} />
                </>
              ) : (
                <Rect x={0} y={0} width={screen.width} height={screen.height} fill={DIM} />
              )}
            </Svg>
          </View>
        ) : null}
        {step && cardPlace ? (
          <View style={[styles.card, cardPlace]}>
            <Text variant="small" tone="muted">
              {t('habitsTour.stepOf', { n: index + 1, total })}
            </Text>
            <View ref={titleRef} accessible accessibilityRole="header">
              <Text variant="heading">{t(`habitsTour.steps.${step}.title`)}</Text>
            </View>
            <Text variant="body">{t(`habitsTour.steps.${step}.body`)}</Text>
            <View style={styles.actions}>
              {isLast ? null : <Button label={t('habitsTour.skip')} variant="ghost" size="sm" onPress={end} />}
              <View style={styles.forward}>
                {index > 0 ? <Button label={t('habitsTour.back')} variant="outline" size="sm" onPress={handleBack} /> : null}
                <Button label={isLast ? t('habitsTour.done') : t('habitsTour.next')} size="sm" onPress={handleNext} />
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
