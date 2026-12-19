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
import { ChevronLeft, ChevronRight, LockKeyhole, X } from 'lucide-react-native';
import { flowerCount, flowerKind, flowerPaths, gardenBeds, isCustomPeriodic, type HabitBed, type LocalDate, type ProgramBed } from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { useSinName } from '@/components/practice/sin/use-sin-name';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { flowerAt, plotFlowers, type FlowerPlot } from '@/lib/practice/record-garden';
import { habitFor } from '@/lib/practice/reminders';
import { useDateNames, usePlanDays } from '@/lib/practice/use-habits-hub';
import { useProgramReveal } from '@/lib/practice/use-program-reveal';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { planTitleOf } from '@/components/practice/hub/HeartCards';
import { radius, space, useStyles, useTheme, type Theme } from '@/theme';
import { Button, Icon, IconButton, Text, TextLink } from '@/ui';
import { addMonths, dateLine, monthEnd, monthStart, monthTitle, type DateNames } from '@/lib/practice/calendar-grid';

export interface GardenPeriod {
  kind: 'week' | 'month';
  current: boolean;
}

interface Picked {
  key: string;
  date: LocalDate;
  /** Changes on every tap, so the same flower blooms again. */
  tap: number;
}

const STROKE = 1.2;
const BLOOM_MS = 280;
/** Keeps a name in the other script whole inside the sentence (React Native has no `<bdi>`). */
const isolate = (text: string) => `⁨${text}⁩`;
const noteDate = (date: LocalDate, names: DateNames) => dateLine(date, names, 0, false);

const makeStyles = (t: Theme) => ({
  root: { gap: space.xl },
  nav: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  navSpacer: { width: 48, height: 48 },
  bed: { gap: space.sm },
  bedHead: { flexDirection: 'row' as const, alignItems: 'baseline' as const, justifyContent: 'space-between' as const, gap: space.md },
  grow: { flex: 1, minWidth: 0 },
  ground: { borderBottomWidth: 1, borderBottomColor: t.colors.border, paddingBottom: 2, borderRadius: radius.control },
  groundPressed: { backgroundColor: t.colors.muted },
  note: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: space.sm, padding: space.md, borderRadius: radius.card, backgroundColor: t.colors.muted },
  noteText: { flex: 1, minWidth: 0, gap: 2 },
  covered: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, padding: space.md, borderRadius: radius.card, backgroundColor: t.colors.muted },
});

/** «شهر» as a garden: its own month arrows (no next month after the current one), then the month's beds. */
export function GardenMonth({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const names = useDateNames();
  const current = monthStart(today);
  const [month, setMonth] = useState(current);
  const isCurrent = month >= current;
  return (
    <View style={styles.root}>
      <View style={styles.nav}>
        <IconButton icon={locale === 'ar' ? ChevronRight : ChevronLeft} label={t('practice.hub.previousMonth')} onPress={() => setMonth((m) => addMonths(m, -1))} />
        <View style={styles.grow}>
          <Text variant="heading" align="center">
            {monthTitle(month, names)}
          </Text>
          <Text variant="small" tone="muted" align="center">
            {t('habitsHub.record.garden.monthLead')}
          </Text>
        </View>
        {isCurrent ? (
          <View style={styles.navSpacer} />
        ) : (
          <IconButton icon={locale === 'ar' ? ChevronLeft : ChevronRight} label={t('practice.hub.nextMonth')} onPress={() => setMonth((m) => addMonths(m, 1))} />
        )}
      </View>
      <RecordGarden from={month} to={monthEnd(month)} today={today} period={{ kind: 'month', current: isCurrent }} empty={t('habitsHub.record.garden.monthEmpty')} />
    </View>
  );
}

export function RecordGarden({ from, to, today, period, days, empty }: { from: LocalDate; to: LocalDate; today: LocalDate; period: GardenPeriod; days?: readonly LocalDate[]; empty: string }) {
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
  const [picked, setPicked] = useState<Picked | null>(null);
  const [named, setNamed] = useState<string | null>(null);
  // The program flowers count only while their beds are open: a total with hidden flowers in it would give them away.
  const planted = flowerCount(habitBeds) + (revealed ? flowerCount(programBeds) : 0);
  const plantedLine = t(`habitsHub.record.garden.planted.${period.kind}${period.current ? '' : 'Past'}`, { count: planted });
  const pick = (key: string, date: LocalDate | null) => {
    setNamed(null);
    setPicked((p) => (date === null ? null : { key, date, tap: (p?.tap ?? 0) + 1 }));
  };
  const shared = { days, picked, onPick: pick };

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
        const note = picked?.key === bed.planId ? t('habitsHub.record.garden.note.habit', { title: isolate(title), date: noteDate(picked.date, names) }) : null;
        return (
          <Bed key={bed.planId} bedKey={bed.planId} title={title} flowers={bed.flowers} kind={flowerKind(bed.planId)} {...shared}>
            {note ? <GardenNote line={note} planted={plantedLine} onClose={() => pick(bed.planId, null)} /> : null}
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
            const key = `program-${bed.index}`;
            const title = programBeds.length > 1 ? t('habitsHub.record.garden.programTitleNumbered', { n: bed.index + 1 }) : t('habitsHub.lighten.title');
            const mine = picked?.key === key ? picked : null;
            const showsName = mine !== null && named === `${key}:${mine.date}`;
            const date = mine ? noteDate(mine.date, names) : '';
            const line = showsName
              ? t('habitsHub.record.garden.note.programNamed', { name: isolate(sinName(bed.sinSlug)), date })
              : t('habitsHub.record.garden.note.program', { date });
            return (
              <Bed key={key} bedKey={key} title={title} flowers={bed.flowers} kind={flowerKind(key)} {...shared}>
                {mine ? (
                  <GardenNote
                    line={line}
                    planted={plantedLine}
                    showName={showsName ? undefined : () => setNamed(`${key}:${mine.date}`)}
                    onClose={() => pick(key, null)}
                  />
                ) : null}
              </Bed>
            );
          })
        : null}
    </View>
  );
}

interface BedProps {
  bedKey: string;
  title: string;
  flowers: readonly LocalDate[];
  kind: number;
  days?: readonly LocalDate[];
  picked: Picked | null;
  onPick: (key: string, date: LocalDate | null) => void;
  children: React.ReactNode;
}

/** One bed: its name and count, then its flowers on a ground line, drawn as one SVG and pressed as one button. */
function Bed({ bedKey, title, flowers, kind, days, picked, onPick, children }: BedProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { colors, rtl } = useTheme();
  const [width, setWidth] = useState(0);
  const plot = useMemo(() => plotFlowers(flowers, width, rtl, days), [flowers, width, rtl, days]);
  const chosen = picked?.key === bedKey ? picked : null;
  const count = flowers.length;
  const countWords = count > 0 ? t('habitsHub.record.garden.flowers', { count }) : '';
  const paths = useMemo(() => {
    const drawn = plot.spots.filter((s) => s.date !== chosen?.date).map((s) => flowerPaths(kind, s.x, s.y, plot.scale));
    return { outline: drawn.map((p) => p.outline).join(''), heart: drawn.map((p) => p.heart).join('') };
  }, [plot, kind, chosen?.date]);
  const chosenSpot = chosen ? plot.spots.find((s) => s.date === chosen.date) : undefined;
  const handlePress = (event: GestureResponderEvent) => {
    const date = flowerAt(plot, event.nativeEvent.locationX, event.nativeEvent.locationY);
    if (!date) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onPick(bedKey, date);
  };
  const latest = () => onPick(bedKey, flowers[flowers.length - 1] ?? null);
  const ground = (
    <View style={{ height: plot.bedHeight }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} pointerEvents="none">
      {width > 0 ? (
        <Svg width={width} height={plot.bedHeight}>
          <Path d={paths.outline} fill={colors.link} fillOpacity={0.16} stroke={colors.link} strokeWidth={STROKE * plot.scale} strokeLinecap="round" strokeLinejoin="round" />
          {paths.heart ? <Path d={paths.heart} fill={colors.link} /> : null}
        </Svg>
      ) : null}
      {chosen && chosenSpot ? (
        // `start`, not `left`: React Native swaps left and right in Arabic, while the SVG's x counts from the left.
        <Bloom key={`${chosen.date}-${chosen.tap}`} kind={kind} plot={plot} start={rtl ? width - chosenSpot.x - plot.width : chosenSpot.x} y={chosenSpot.y} />
      ) : null}
    </View>
  );
  return (
    <View style={styles.bed}>
      <View style={styles.bedHead}>
        <Text variant="body" weight="medium" numberOfLines={1} style={styles.grow}>
          {title}
        </Text>
        <Text variant="small" tone="muted">
          {countWords}
        </Text>
      </View>
      {count > 0 ? (
        <Pressable
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={t('habitsHub.record.garden.bedLabel', { title, flowers: countWords })}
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

/** The tapped flower's note: its day, then what was planted in the period; read out when it opens. */
function GardenNote({ line, planted, showName, onClose }: { line: string; planted: string; showName?: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${line}. ${planted}`);
  }, [line, planted]);
  return (
    <View style={styles.note} accessibilityLiveRegion="polite">
      <View style={styles.noteText}>
        <Text variant="small" weight="medium">
          {line}
        </Text>
        <Text variant="small" tone="muted">
          {planted}
        </Text>
        {showName ? <TextLink label={t('habitsHub.record.garden.showName')} onPress={showName} /> : null}
      </View>
      <IconButton icon={X} label={t('common.close')} onPress={onClose} />
    </View>
  );
}
