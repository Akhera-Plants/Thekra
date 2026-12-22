/**
 * «سجلّي» as a garden (owner request 2026-12-19; the website's twin is frontend/…/record/RecordGarden.tsx): one bed per
 * habit with a flower for each day it was done with any amount, then «تخفّف» behind the same cover as its totals
 * (`useProgramReveal`), a flower for each day the sin was left. A missed day draws nothing.
 * A bed is one SVG (all its flowers in two joined paths) and one button: a tap picks the flower under the finger
 * (`flowerAt`), which blooms, and opens a short note under the bed. A program bed never shows the sin's name; its note
 * names it only after «اعرض الاسم».
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { LockKeyhole, X } from 'lucide-react-native';
import { flowerCount, flowerKind, flowerPaths, gardenBeds, isCustomPeriodic, isPeopleRight, type HabitBed, type LocalDate, type ProgramBed } from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { useSinName } from '@/components/practice/sin/use-sin-name';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { flowerAt, plotFlowers, type FlowerPlot } from '@/lib/practice/record-garden';
import { habitFor } from '@/lib/practice/reminders';
import { useDateNames, usePlanDays } from '@/lib/practice/use-habits-hub';
import { useProgramReveal } from '@/lib/practice/use-program-reveal';
import { useSinScreenShield } from '@/lib/practice/use-sin-screen-shield';
import { SinCaptureNote } from '@/components/practice/sin/SinCapture';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { planTitleOf } from '@/components/practice/hub/HeartCards';
import { radius, space, useStyles, useTheme, type Theme } from '@/theme';
import { Button, Icon, IconButton, Text, TextLink } from '@/ui';
import { dateLine, type DateNames } from '@/lib/practice/calendar-grid';

interface Picked {
  key: string;
  date: LocalDate;
  /** Changes on every tap, so the same flower blooms again. */
  tap: number;
}

const STROKE = 1.2;
const NO_DAYS: readonly LocalDate[] = [];
const BLOOM_MS = 280;
/** Keeps a name in the other script whole inside the sentence (React Native has no `<bdi>`). */
const isolate = (text: string) => `⁨${text}⁩`;
const noteDate = (date: LocalDate, names: DateNames) => dateLine(date, names, 0, false);

const makeStyles = (t: Theme) => ({
  root: { gap: space.xl },
  bed: { gap: space.sm },
  bedHead: { flexDirection: 'row' as const, alignItems: 'baseline' as const, justifyContent: 'space-between' as const, gap: space.md },
  grow: { flex: 1, minWidth: 0 },
  ground: { borderBottomWidth: 1, borderBottomColor: t.colors.border, paddingBottom: 2, borderRadius: radius.control },
  groundPressed: { backgroundColor: t.colors.muted },
  note: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: space.sm, padding: space.md, borderRadius: radius.card, backgroundColor: t.colors.muted },
  noteText: { flex: 1, minWidth: 0, gap: 2 },
  covered: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, padding: space.md, borderRadius: radius.card, backgroundColor: t.colors.muted },
});

/** The month's beds; `current` says «هذا الشهر» or «ذلك الشهر» in the tapped flower's note. */
export function RecordGarden({ from, to, today, current, empty }: { from: LocalDate; to: LocalDate; today: LocalDate; current: boolean; empty: string }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const habits = usePracticeCatalog(locale).data?.habits;
  const planDays = usePlanDays();
  const { hasPrograms, revealed, reveal } = useProgramReveal();
  const { name: sinName } = useSinName();
  const names = useDateNames();
  const beds = useMemo(
    () => gardenBeds(store, from, to, today, { ...planDays, isPeriodicAct: (p) => isCustomPeriodic(p) || habitFor(p, habits ?? [])?.kind === 'periodic' }),
    [store, from, to, today, planDays, habits],
  );
  const habitBeds = beds.filter((b): b is HabitBed => b.kind === 'habit');
  const programBeds = beds.filter((b): b is ProgramBed => b.kind === 'program');
  const showsPrograms = revealed && programBeds.length > 0;
  useSinScreenShield(showsPrograms);
  const programCount = new Set(programBeds.map((b) => b.index)).size;
  const [picked, setPicked] = useState<Picked | null>(null);
  const [named, setNamed] = useState<string | null>(null);
  // The program flowers count only while their beds are open: a total with hidden flowers in it would give them away.
  // People's rights are not counted: their flowers stand in their bed, with no number beside it nor in the month's total.
  const rights = new Set([...store.plans.filter(isPeopleRight).map((p) => p.id), ...store.programs.filter(isPeopleRight).map((p) => p.sinSlug)]);
  const planted =
    flowerCount(habitBeds.filter((b) => !rights.has(b.planId))) + (revealed ? flowerCount(programBeds.filter((b) => !rights.has(b.sinSlug))) : 0);
  const plantedLine = t(current ? 'habitsHub.record.garden.planted.month' : 'habitsHub.record.garden.planted.monthPast', { count: planted });
  const pick = (key: string, date: LocalDate | null) => {
    setNamed(null);
    setPicked((p) => (date === null ? null : { key, date, tap: (p?.tap ?? 0) + 1 }));
  };
  const shared = { picked, onPick: pick };

  if (habitBeds.length === 0 && (!hasPrograms || (revealed && programBeds.length === 0))) {
    return (
      <Text variant="body" tone="muted">
        {empty}
      </Text>
    );
  }
  return (
    <View style={styles.root}>
      {habitBeds.map((bed) => {
        const plan = store.plans.find((p) => p.id === bed.planId);
        if (!plan) return null;
        const title = planTitleOf(plan, habits ?? [], locale);
        const key = habitBedKey(bed);
        // An old run (before a relapse) keeps its row, with its performed days; the new one says it is a new count.
        const runLine = bed.run?.archived
          ? t('habitsHub.record.garden.run.past', { count: bed.run.performed })
          : bed.run && (plan.method?.runs?.length ?? 0) > 0
            ? t('habitsHub.record.garden.run.current')
            : undefined;
        const mine = picked?.key === key ? picked : null;
        const noteKey = mine && bed.slipDays?.includes(mine.date) ? 'slip' : 'habit';
        const note = mine ? t(`habitsHub.record.garden.note.${noteKey}`, { title: isolate(title), date: noteDate(mine.date, names) }) : null;
        return (
          <Bed
            key={key}
            bedKey={key}
            title={title}
            subtitle={runLine}
            flowers={bed.flowers}
            slipDays={bed.slipDays}
            kind={flowerKind(bed.planId)}
            isUncounted={rights.has(bed.planId)}
            {...shared}
          >
            {note ? <GardenNote line={note} planted={rights.has(bed.planId) ? undefined : plantedLine} onClose={() => pick(key, null)} /> : null}
          </Bed>
        );
      })}
      {hasPrograms && !revealed ? (
        <View style={styles.covered}>
          <Icon icon={LockKeyhole} size={18} tone="muted" />
          <Text variant="small" tone="muted" style={styles.grow}>
            {t('habitsHub.lighten.coveredTotal')}
          </Text>
          <Button label={t('habitsHub.lighten.show')} size="sm" variant="outline" onPress={() => void reveal()} />
        </View>
      ) : null}
      {revealed
        ? programBeds.map((bed) => {
            const key = bed.run ? `program-${bed.index}:${bed.run.from}` : `program-${bed.index}`;
            const title = programCount > 1 ? t('habitsHub.record.garden.programTitleNumbered', { n: bed.index + 1 }) : t('habitsHub.lighten.title');
            const runLine = bed.run?.archived
              ? t('habitsHub.record.garden.run.past', { count: bed.run.performed })
              : programBeds.some((b) => b.index === bed.index && b.run?.archived)
                ? t('habitsHub.record.garden.run.current')
                : undefined;
            const mine = picked?.key === key ? picked : null;
            const slip = mine !== null && (bed.slipDays?.includes(mine.date) ?? false);
            const showsName = mine !== null && named === `${key}:${mine.date}`;
            const date = mine ? noteDate(mine.date, names) : '';
            const line = slip
              ? t('habitsHub.record.garden.note.programSlip', { date })
              : showsName
                ? t('habitsHub.record.garden.note.programNamed', { name: isolate(sinName(bed.sinSlug)), date })
                : t('habitsHub.record.garden.note.program', { date });
            return (
              <Bed key={key} bedKey={key} title={title} subtitle={runLine} flowers={bed.flowers} slipDays={bed.slipDays} kind={flowerKind(`program-${bed.index}`)} isUncounted={rights.has(bed.sinSlug)} {...shared}>
                {mine ? (
                  <GardenNote
                    line={line}
                    planted={rights.has(bed.sinSlug) ? undefined : plantedLine}
                    showName={showsName || slip ? undefined : () => setNamed(`${key}:${mine.date}`)}
                    onClose={() => pick(key, null)}
                  />
                ) : null}
              </Bed>
            );
          })
        : null}
      {showsPrograms ? <SinCaptureNote /> : null}
    </View>
  );
}

/** A habit's bed key: its plan, and its run when a relapse split it into rows («منهجية الزلّات»). */
function habitBedKey(bed: HabitBed): string {
  return bed.run ? `${bed.planId}:${bed.run.from}` : bed.planId;
}

/** A slip day's mark: a short low dash where its flower would stand. */
function slipMark(x: number, y: number, plot: FlowerPlot): string {
  const foot = y + plot.height - 3;
  return `M${x + plot.width * 0.3} ${foot}H${x + plot.width * 0.7}`;
}

interface BedProps {
  bedKey: string;
  title: string;
  /** «عدّ سابق…» / «عدّ جديد» when a relapse split the habit into rows. */
  subtitle?: string;
  flowers: readonly LocalDate[];
  /** «يوم زلّة»: a small mark in its place among the days, no flower. */
  slipDays?: readonly LocalDate[];
  kind: number;
  /** People's rights: the flowers alone, without their number. */
  isUncounted: boolean;
  picked: Picked | null;
  onPick: (key: string, date: LocalDate | null) => void;
  children: React.ReactNode;
}

/** One bed: its name and count, then its flowers on a ground line, drawn as one SVG and pressed as one button. */
function Bed({ bedKey, title, subtitle, flowers, slipDays = NO_DAYS, kind, isUncounted, picked, onPick, children }: BedProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { colors, rtl } = useTheme();
  const [width, setWidth] = useState(0);
  // Flowers and slip marks follow each other in date order.
  const days = useMemo(() => [...flowers, ...slipDays].sort(), [flowers, slipDays]);
  const plot = useMemo(() => plotFlowers(days, width, rtl), [days, width, rtl]);
  const chosen = picked?.key === bedKey ? picked : null;
  const count = days.length;
  const flowerWords = flowers.length > 0 ? t('habitsHub.record.garden.flowers', { count: flowers.length }) : '';
  const slipWords = slipDays.length > 0 ? t('habitsHub.record.garden.slipDays', { count: slipDays.length }) : '';
  const countWords = isUncounted ? '' : [flowerWords, slipWords].filter(Boolean).join(' · ');
  const paths = useMemo(() => {
    const slips = new Set(slipDays);
    const spots = plot.spots.filter((s) => s.date !== chosen?.date);
    const drawn = spots
      .filter((s) => !slips.has(s.date))
      .map((s) => flowerPaths(kind, s.x, s.y, plot.scale));
    const marks = spots.filter((s) => slips.has(s.date)).map((s) => slipMark(s.x, s.y, plot));
    return { outline: drawn.map((p) => p.outline).join(''), heart: drawn.map((p) => p.heart).join(''), slips: marks.join('') };
  }, [plot, kind, chosen?.date, slipDays]);
  const chosenSpot = chosen ? plot.spots.find((s) => s.date === chosen.date) : undefined;
  const handlePress = (event: GestureResponderEvent) => {
    const date = flowerAt(plot, event.nativeEvent.locationX, event.nativeEvent.locationY);
    if (!date) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onPick(bedKey, date);
  };
  const latest = () => onPick(bedKey, days[days.length - 1] ?? null);
  const ground = (
    <View style={{ height: plot.bedHeight }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} pointerEvents="none">
      {width > 0 ? (
        <Svg width={width} height={plot.bedHeight} style={{ overflow: 'visible' }}>
          {paths.slips ? <Path d={paths.slips} stroke={colors.mutedForeground} strokeWidth={2} strokeLinecap="round" /> : null}
          <Path d={paths.outline} fill={colors.link} fillOpacity={0.16} stroke={colors.link} strokeWidth={STROKE * plot.scale} strokeLinecap="round" strokeLinejoin="round" />
          {paths.heart ? <Path d={paths.heart} fill={colors.link} /> : null}
        </Svg>
      ) : null}
      {chosen && chosenSpot && !slipDays.includes(chosen.date) ? (
        // `start`, not `left`: React Native swaps left and right in Arabic, while the SVG's x counts from the left.
        <Bloom key={`${chosen.date}-${chosen.tap}`} kind={kind} plot={plot} start={rtl ? width - chosenSpot.x - plot.width : chosenSpot.x} y={chosenSpot.y} />
      ) : null}
    </View>
  );
  return (
    <View style={styles.bed}>
      <View style={styles.bedHead}>
        <View style={styles.grow}>
          <Text variant="body" weight="medium" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="small" tone="muted">
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Text variant="small" tone="muted">
          {countWords}
        </Text>
      </View>
      {count > 0 ? (
        <Pressable
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={isUncounted ? title : t('habitsHub.record.garden.bedLabel', { title, flowers: countWords })}
          accessibilityState={{ expanded: chosen !== null }}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={latest}
          style={({ pressed }) => [styles.ground, pressed && styles.groundPressed]}
        >
          {ground}
        </Pressable>
      ) : (
        <View style={styles.ground}>{ground}</View>
      )}
      {children}
    </View>
  );
}

/** The tapped flower, drawn fuller on top of its bed and blooming once from its foot; with «تقليل الحركة» it only fills. */
function Bloom({ kind, plot, start, y }: { kind: number; plot: FlowerPlot; start: number; y: number }) {
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled || reduced) return;
        const half = BLOOM_MS / 2;
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.22, duration: half, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.timing(scale, { toValue: 1, duration: half, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]).start();
      });
    return () => {
      cancelled = true;
    };
  }, [scale]);
  const { outline, heart } = flowerPaths(kind, 0, 0, plot.scale);
  return (
    <Animated.View style={{ position: 'absolute', start, top: y, width: plot.width, height: plot.height, transformOrigin: 'bottom', transform: [{ scale }] }}>
      <Svg width={plot.width} height={plot.height} style={{ overflow: 'visible' }}>
        <Path d={outline} fill={colors.link} fillOpacity={0.45} stroke={colors.link} strokeWidth={STROKE * plot.scale} strokeLinecap="round" strokeLinejoin="round" />
        {heart ? <Path d={heart} fill={colors.link} /> : null}
      </Svg>
    </Animated.View>
  );
}

/** The tapped flower's note: its day, then what was planted in the month; read out when it opens. */
function GardenNote({ line, planted, showName, onClose }: { line: string; planted?: string; showName?: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(planted ? `${line}. ${planted}` : line);
  }, [line, planted]);
  return (
    <View style={styles.note} accessibilityLiveRegion="polite">
      <View style={styles.noteText}>
        <Text variant="small" weight="medium">
          {line}
        </Text>
        {planted ? (
          <Text variant="small" tone="muted">
            {planted}
          </Text>
        ) : null}
        {showName ? <TextLink label={t('habitsHub.record.garden.showName')} onPress={showName} /> : null}
      </View>
      <IconButton icon={X} label={t('common.close')} onPress={onClose} />
    </View>
  );
}
