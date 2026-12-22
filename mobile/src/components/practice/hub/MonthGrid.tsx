/**
 * A month as a 7-column grid, shared by «سجلّي» (presence marks) and the calendar page (sunnah occasions only), after
 * the website's MonthGrid. The first day of the week sits at the reading start; each
 * day is a rounded tile and a button labelled with its full Gregorian and Hijri date; the selected day is filled,
 * today outlined, a small green dot in the end corner marks an occasion, and on the hub a mark under the number shows
 * whether some or all of the day was done (PresenceDot: empty ring, half, full); a small cloud in the start corner marks
 * a heavy day («انشغالات طارئة», the «حال يومي» icon). The Hijri months under the title and
 * in the day labels can be left out (`showHijri`, «إظهار التاريخ الهجري» in «سجلّي»).
 */

import React, { memo, useCallback, useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CloudSun } from 'lucide-react-native';
import type { LocalDate } from '@thekra/practice-core';
import { dayTitle, hijriMonthsTitle, monthTitle, monthWeeks, shortDayTitle, weekdayOrder } from '@/lib/practice/calendar-grid';
import type { PresenceMark } from '@/lib/practice/hub';
import { useDateNames } from '@/lib/practice/use-habits-hub';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { radius, space, useStyles, useTheme, type Theme } from '@/theme';
import { BackChevron, ForwardChevron, Icon, Text } from '@/ui';
import { PresenceDot } from './PresenceDot';

const OCCASION_DOT = 6;

const makeStyles = (t: Theme) => ({
  root: { gap: space.xs },
  header: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xs },
  titles: { flex: 1 },
  row: { flexDirection: 'row' as const, gap: space.xs },
  weekday: { flex: 1, alignItems: 'center' as const, paddingVertical: space.xs },
  cell: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.xs,
    paddingVertical: 6,
    borderRadius: radius.panel,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  blank: { flex: 1 },
  today: { borderColor: t.colors.ring },
  selected: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  pressed: { backgroundColor: t.colors.accent },
  number: { lineHeight: 18 },
  occasionDot: {
    position: 'absolute' as const,
    top: 5,
    end: 5,
    width: OCCASION_DOT,
    height: OCCASION_DOT,
    borderRadius: radius.full,
    backgroundColor: t.colors.link,
  },
  occasionOnSelected: { backgroundColor: t.colors.primaryForeground },
  heavyMark: { position: 'absolute' as const, top: 3, start: 3 },
  step: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.card,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stepPressed: { backgroundColor: t.colors.accent, borderColor: t.colors.ring },
});

export interface StepButtonProps {
  direction: 'back' | 'forward';
  label: string;
  onPress: () => void;
}

/** A framed round previous/next control (44, 48 with the slop) whose chevron points the reading way. */
export function StepButton({ direction, label, onPress }: StepButtonProps) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={2}
      android_ripple={{ color: colors.accent, borderless: true, radius: 22 }}
      style={({ pressed }) => [styles.step, pressed && styles.stepPressed]}
    >
      {direction === 'back' ? <BackChevron size={20} tone="muted" /> : <ForwardChevron size={20} tone="muted" />}
    </Pressable>
  );
}

export interface MonthGridProps {
  /** Any day of the month to show. */
  month: LocalDate;
  /** First weekday (0 = Sunday), see `firstWeekday`. */
  first: number;
  today: LocalDate;
  selected: LocalDate | null;
  /** The Hijri months and dates (default on: the calendar page is a Hijri calendar). */
  showHijri?: boolean;
  /** Presence per day («سجلّي»); absent on the calendar page. */
  marks?: ReadonlyMap<LocalDate, PresenceMark>;
  /** The heavy days («سجلّي»), marked with a small cloud. */
  heavy?: ReadonlySet<LocalDate>;
  /** Days with a sunnah occasion. */
  occasions?: ReadonlySet<LocalDate>;
  onSelect: (date: LocalDate) => void;
  onShiftMonth: (delta: number) => void;
}

interface CellModel {
  date: LocalDate;
  label: string;
  mark: PresenceMark | undefined;
  occasion: boolean;
  heavy: boolean;
}

export function MonthGrid({ month, first, today, selected, showHijri = true, marks, heavy, occasions, onSelect, onShiftMonth }: MonthGridProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const names = useDateNames();
  const hijriOffset = usePracticeStore((s) => s.store.settings.hijriOffset);

  const weeks = useMemo<(CellModel | null)[][]>(
    () =>
      monthWeeks(month, first).map((week) =>
        week.map((date) => {
          if (!date) return null;
          // An empty ring on a past day with nothing logged, nothing on a day to come nor before the first habit (the
          // marks start on its day, round 9 ت-14).
          const mark = marks && date <= today ? marks.get(date) : undefined;
          const occasion = occasions?.has(date) ?? false;
          const isHeavy = heavy?.has(date) ?? false;
          const parts = [showHijri ? dayTitle(date, hijriOffset, names) : shortDayTitle(date, names)];
          if (date === today) parts.push(t('practice.today'));
          if (mark === 'full') parts.push(t('practice.hub.markFull'));
          if (mark === 'partial') parts.push(t('practice.hub.markPartial'));
          if (occasion) parts.push(t('practice.hub.occasionTag'));
          if (isHeavy) parts.push(t('habitsHub.dayState.states.busy'));
          return { date, label: parts.join(t('practice.hub.separator')), mark, occasion, heavy: isHeavy };
        }),
      ),
    [month, first, marks, heavy, occasions, showHijri, hijriOffset, names, today, t],
  );
  const hijri = useMemo(
    () => (showHijri ? hijriMonthsTitle(month, hijriOffset, names, t('practice.hub.separator')) : null),
    [showHijri, month, hijriOffset, names, t],
  );
  const handlePrev = useCallback(() => onShiftMonth(-1), [onShiftMonth]);
  const handleNext = useCallback(() => onShiftMonth(1), [onShiftMonth]);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.titles}>
          <Text variant="heading" accessibilityRole="header">
            {monthTitle(month, names)}
          </Text>
          {hijri ? (
            <Text variant="caption" tone="muted">
              {hijri}
            </Text>
          ) : null}
        </View>
        <StepButton direction="back" label={t('practice.hub.previousMonth')} onPress={handlePrev} />
        <StepButton direction="forward" label={t('practice.hub.nextMonth')} onPress={handleNext} />
      </View>

      <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {weekdayOrder(first).map((day) => (
          <View key={day} style={styles.weekday}>
            <Text variant="caption" tone="muted" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              {t(`practice.hub.weekdayShort.${day}`)}
            </Text>
          </View>
        ))}
      </View>

      {weeks.map((week) => (
        <View key={week.find(Boolean)?.date} style={styles.row}>
          {week.map((cell, i) =>
            cell ? (
              <MonthCell
                key={cell.date}
                date={cell.date}
                label={cell.label}
                mark={cell.mark}
                hasMarks={Boolean(marks)}
                occasion={cell.occasion}
                heavy={cell.heavy}
                isToday={cell.date === today}
                isSelected={cell.date === selected}
                onSelect={onSelect}
              />
            ) : (
              <View key={`blank-${i}`} style={styles.blank} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

interface MonthCellProps {
  date: LocalDate;
  label: string;
  mark: PresenceMark | undefined;
  /** «سجلّي» shows presence under the number; the calendar page does not. */
  hasMarks: boolean;
  occasion: boolean;
  heavy: boolean;
  isToday: boolean;
  isSelected: boolean;
  onSelect: (date: LocalDate) => void;
}

const MonthCell = memo(function MonthCell({ date, label, mark, hasMarks, occasion, heavy, isToday, isSelected, onSelect }: MonthCellProps) {
  const styles = useStyles(makeStyles);
  const handlePress = useCallback(() => onSelect(date), [onSelect, date]);
  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
      style={({ pressed }) => [styles.cell, isToday && styles.today, pressed && !isSelected && styles.pressed, isSelected && styles.selected]}
    >
      {occasion ? <View style={[styles.occasionDot, isSelected && styles.occasionOnSelected]} /> : null}
      {heavy ? (
        <View style={styles.heavyMark}>
          <Icon icon={CloudSun} size={10} tone={isSelected ? 'inverse' : 'muted'} />
        </View>
      ) : null}
      <Text
        variant="small"
        weight={isToday || isSelected ? 'semibold' : 'medium'}
        tone={isSelected ? 'inverse' : 'default'}
        style={styles.number}
        maxFontSizeMultiplier={1.2}
      >
        {String(Number(date.slice(8, 10)))}
      </Text>
      {hasMarks ? <PresenceDot level={mark} inverted={isSelected} /> : null}
    </Pressable>
  );
});
