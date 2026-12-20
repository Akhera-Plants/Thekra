/**
 * «سجلّي › بستان»: the week and the month around the beds (`RecordGarden`). Each keeps its own arrows, like the table;
 * the week also keeps the table's day heads, so a past day still opens `DaySheet`.
 */

import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, CloudSun } from 'lucide-react-native';
import { addDays, heavyDaysIn, weekDays, weekStart, weekday as weekdayOf, type LocalDate } from '@thekra/practice-core';
import { addMonths, monthEnd, monthStart, monthTitle, weekRangeTitle } from '@/lib/practice/calendar-grid';
import { STRIP_WEEKS_BACK } from '@/lib/practice/hub-view';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useDateNames } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Icon, IconButton, Text } from '@/ui';
import { RecordGarden } from './RecordGarden';

const makeStyles = (t: Theme) => ({
  root: { gap: space.xl },
  nav: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  navSpacer: { width: 48, height: 48 },
  grow: { flex: 1, minWidth: 0 },
  days: { flexDirection: 'row' as const },
  day: { flex: 1, alignItems: 'center' as const, minHeight: 48, justifyContent: 'center' as const, borderRadius: radius.control },
  dayPressed: { backgroundColor: t.colors.accent },
  num: { fontVariant: ['tabular-nums' as const] },
  legend: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
});

/** «أسبوع» as a garden: the week arrows and day heads of the table (a past day opens it), then the week's beds. */
export function GardenWeek({ today, onOpenDay }: { today: LocalDate; onOpenDay: (d: LocalDate) => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const names = useDateNames();
  const store = usePracticeStore((s) => s.store);
  const reviewDay = usePracticeStore((s) => s.heart.prefs.reviewDay);
  const [offset, setOffset] = useState(0);
  const start = addDays(weekStart(today, reviewDay), offset * 7);
  const days = weekDays(start, reviewDay);
  const end = days[6]!;
  const heavy = useMemo(() => new Set(heavyDaysIn(store, start, end)), [store, start, end]);
  const heavyWord = t('habitsHub.dayState.states.busy');
  return (
    <View style={styles.root}>
      <View style={styles.nav}>
        <IconButton icon={locale === 'ar' ? ChevronRight : ChevronLeft} label={t('habitsHub.week.previous')} onPress={() => setOffset((o) => Math.max(-STRIP_WEEKS_BACK * 6, o - 1))} />
        <View style={styles.grow}>
          <Text variant="heading" align="center">
            {t('habitsHub.record.weekTitle')}
          </Text>
          <Text variant="small" tone="muted" align="center">
            {weekRangeTitle(end, names)}
          </Text>
        </View>
        {offset >= 0 ? (
          <View style={styles.navSpacer} />
        ) : (
          <IconButton icon={locale === 'ar' ? ChevronLeft : ChevronRight} label={t('habitsHub.week.next')} onPress={() => setOffset((o) => Math.min(0, o + 1))} />
        )}
      </View>
      <Text variant="small" tone="muted">
        {t('habitsHub.record.garden.weekLead')}
      </Text>
      <View style={styles.days}>
        {days.map((d) => {
          const opens = d <= today;
          const dayName = `${names.weekday(weekdayOf(d))} ${Number(d.slice(8))}`;
          return (
            <Pressable
              key={d}
              disabled={!opens}
              onPress={() => onOpenDay(d)}
              accessibilityRole="button"
              accessibilityLabel={heavy.has(d) ? `${dayName}${t('practice.hub.separator')}${heavyWord}` : dayName}
              style={({ pressed }) => [styles.day, pressed && opens && styles.dayPressed]}
            >
              <Text variant="caption" tone={d === today ? 'link' : 'muted'} numberOfLines={1}>
                {t(`practice.hub.weekdayShort.${weekdayOf(d)}`)}
              </Text>
              <Text variant="small" weight={d === today ? 'semibold' : 'regular'} tone={d === today ? 'link' : opens ? 'default' : 'muted'} style={styles.num}>
                {String(Number(d.slice(8)))}
              </Text>
              {heavy.has(d) ? <Icon icon={CloudSun} size={12} tone="muted" /> : null}
            </Pressable>
          );
        })}
      </View>
      <RecordGarden from={start} to={end} today={today} days={days} period={{ kind: 'week', current: offset === 0 }} empty={t('practice.noPlans')} />
      {heavy.size > 0 ? (
        <View style={styles.legend}>
          <Icon icon={CloudSun} size={14} tone="muted" />
          <Text variant="caption" tone="muted">
            {heavyWord}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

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
