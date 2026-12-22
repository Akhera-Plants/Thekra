/**
 * «عاداتي › سجلّي» (owner round 6, §4; C-02d, C-03d, C-27): three tabs «بستان العادات · أسبوع · شهر», the garden first and
 * open by default (owner round 10: it took the place of «حصيلة», with its numbers under the flowers).
 * - بستان العادات: the month as a garden, then what the days add up to (`GardenTab.tsx`).
 * - أسبوع: the reference's table — one row per habit (archived ones too, while they have days that week), one column
 *   per day from the review day; a cell is kept, part kept, «لم تتم» (calm), an excused day, or empty when the day was
 *   not one of the habit's days; future days are disabled. A day's head opens that day (`DaySheet`). A heavy day
 *   («انشغالات طارئة», counted as done in «نسبة الالتزام») carries the «حال يومي» cloud under its date.
 * - شهر: our calendar with the presence marks, the occasions and the Hijri dates (±2 days behind its icon); a tapped
 *   day opens `DaySheet` (states, answers of the two questions, «الفرائض», «قضاء», and on a slip the review and
 *   «تعلّم من الخطأ»).
 */

import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CalendarCog, Check, ChevronLeft, ChevronRight, CloudSun, Sparkles, X } from 'lucide-react-native';
import {
  addDays,
  dayLogState,
  shownDayState,
  formatHijriAr,
  heavyDaysIn,
  isCustomPeriodic,
  isArchived,
  isHijriSupported,
  reviewDayOf,
  toHijri,
  updateSettings,
  weekDays,
  weekStart,
  weekday as weekdayOf,
  type DayLogState,
  type LocalDate,
} from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { pick } from '@/lib/practice/catalog-types';
import { monthEnd, weekRangeTitle } from '@/lib/practice/calendar-grid';
import { splitOccasions, weeklyLabel } from '@/lib/practice/habits-view';
import { occasionDates } from '@/lib/practice/hub';
import { STRIP_WEEKS_BACK } from '@/lib/practice/hub-view';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { habitFor } from '@/lib/practice/reminders';
import { useDateNames, useHubDays, useMonthPresence, usePlanDays, usePresenceMarks } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { planTitleOf } from '@/components/practice/hub/HeartCards';
import { PresenceMonth } from '@/components/practice/hub/PresenceMonth';
import { radius, space, useStyles, type Theme } from '@/theme';
import { BottomSheet, Button, Chip, Icon, IconButton, SegmentTabs, Text, Wrap, toast } from '@/ui';
import { DaySheet } from './DaySheet';
import { GardenTab } from './GardenTab';

type Part = 'garden' | 'week' | 'month';
const OFFSETS = [-2, -1, 0, 1, 2];
const CELL = 30;

const makeStyles = (t: Theme) => ({
  root: { gap: space['2xl'] },
  section: { gap: space.md },
  streakRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  num: { fontVariant: ['tabular-nums' as const] },
  grow: { flex: 1, minWidth: 0 },
  navSpacer: { width: 44, height: 44 },
  weekNav: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  table: { borderWidth: 1, borderColor: t.colors.border, borderRadius: radius.card, backgroundColor: t.colors.card, paddingVertical: space.xs },
  tr: { flexDirection: 'row' as const, alignItems: 'center' as const, minHeight: 56, paddingHorizontal: space.sm, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  trLast: { borderBottomWidth: 0 },
  name: { width: 104, paddingEnd: space.xs, gap: 0 },
  head: { width: CELL, alignItems: 'center' as const, minHeight: 48, justifyContent: 'center' as const, borderRadius: radius.control },
  headPressed: { backgroundColor: t.colors.accent },
  cellBox: { width: CELL, alignItems: 'center' as const },
  cell: { width: CELL - 4, height: CELL - 4, borderRadius: 7, borderWidth: 1, borderColor: t.colors.border, alignItems: 'center' as const, justifyContent: 'center' as const },
  cellDone: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  cellPartial: { backgroundColor: t.colors.primarySoft, borderColor: t.colors.link },
  // Owner round 8 (R2–R4: «أحمر أو رمادي»): «لم تتم» a grey ✕ on the card, as calm as the week strip's grey «لم تتم»
  // (round 9 ت-9; the light `muted` reads as green beside «تمّت», so not on it); «ليست مطلوبة» a clear solid edge
  // (control token, 3.3:1) with a dot; a day still to come a dashed edge in the muted text colour (5.4:1), thicker, so
  // it stays visible in light mode and at the legend's size.
  cellNot: { backgroundColor: t.colors.card, borderColor: t.colors.border },
  cellExcused: { backgroundColor: t.colors.muted },
  cellNotAsked: { borderColor: t.colors.controlBorder },
  notAskedDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: t.colors.controlBorder },
  cellUpcoming: { borderStyle: 'dashed' as const, borderColor: t.colors.mutedForeground, borderWidth: 1.5 },
  legend: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.md },
  legendItem: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  weekly: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.sm },
  weeklyItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.xs,
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.card,
  },
  pressed: { backgroundColor: t.colors.muted },
});

export function RecordTab() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { today } = useHubDays();
  const [part, setPart] = useState<Part>('garden');
  const [openDay, setOpenDay] = useState<LocalDate | null>(null);
  return (
    <View style={styles.root}>
      <SegmentTabs
        items={[
          { key: 'garden', label: t('habitsHub.record.gardenTab') },
          { key: 'week', label: t('habitsHub.record.week') },
          { key: 'month', label: t('habitsHub.record.month') },
        ]}
        value={part}
        onChange={setPart}
      />
      {part === 'garden' ? (
        <GardenTab today={today} />
      ) : part === 'week' ? (
        <WeekPart today={today} onOpenDay={setOpenDay} />
      ) : (
        <MonthPart onOpenDay={setOpenDay} />
      )}
      <DaySheet date={openDay} onClose={() => setOpenDay(null)} />
    </View>
  );
}

// ── أسبوع ──────────────────────────────────────────────────────────────────────────────────────────────────────

function WeekPart({ today, onOpenDay }: { today: LocalDate; onOpenDay: (d: LocalDate) => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const names = useDateNames();
  const store = usePracticeStore((s) => s.store);
  const reviewDay = usePracticeStore((s) => reviewDayOf(s.store));
  const habits = usePracticeCatalog(locale).data?.habits ?? [];
  const planDays = usePlanDays();
  const [offset, setOffset] = useState(0);
  const start = addDays(weekStart(today, reviewDay), offset * 7);
  const days = weekDays(start, reviewDay);
  const end = days[6]!;
  const plans = store.plans.filter((p) => !isCustomPeriodic(p) && habitFor(p, habits)?.kind !== 'periodic' && p.createdOn <= end);
  const range = weekRangeTitle(end, names);
  const heavy = useMemo(() => new Set(heavyDaysIn(store, start, end)), [store, start, end]);
  const heavyWord = t('habitsHub.dayState.states.busy');
  const hasUpcomingDay = days.some((d) => d > today);
  return (
    <View style={styles.section}>
      <View style={styles.weekNav}>
        <IconButton icon={locale === 'ar' ? ChevronRight : ChevronLeft} label={t('habitsHub.week.previous')} onPress={() => setOffset((o) => Math.max(-STRIP_WEEKS_BACK * 6, o - 1))} />
        <View style={styles.grow}>
          <Text variant="heading" align="center">
            {t('habitsHub.record.weekTitle')}
          </Text>
          <Text variant="small" tone="muted" align="center">
            {range}
          </Text>
        </View>
        {/* The current week has no next one: a plain spacer, not a dead button (the layout keeps its centre). */}
        {offset >= 0 ? (
          <View style={styles.navSpacer} />
        ) : (
          <IconButton icon={locale === 'ar' ? ChevronLeft : ChevronRight} label={t('habitsHub.week.next')} onPress={() => setOffset((o) => Math.min(0, o + 1))} />
        )}
      </View>
      {plans.length === 0 ? (
        <Text variant="body" tone="muted">
          {t('practice.noPlans')}
        </Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          <View style={[styles.table, { flexGrow: 1 }]}>
            <View style={styles.tr}>
              <Text variant="caption" tone="muted" style={styles.name}>
                {t('habitsHub.record.habit')}
              </Text>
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
                    // A future day is plain muted text (readable, AA), not faded (web parity).
                    style={({ pressed }) => [styles.head, pressed && opens && styles.headPressed]}
                  >
                    <Text variant="caption" tone={d === today ? 'link' : 'muted'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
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
            {plans.map((plan, i) => (
              <View key={plan.id} style={[styles.tr, i === plans.length - 1 && styles.trLast]}>
                <View style={styles.name}>
                  <Text variant="small" weight="medium" numberOfLines={2}>
                    {planTitleOf(plan, habits, locale)}
                  </Text>
                  {isArchived(plan) ? (
                    <Text variant="caption" tone="muted">
                      {t('habitsHub.day.archived')}
                    </Text>
                  ) : null}
                </View>
                {days.map((d) => (
                  <View key={d} style={styles.cellBox}>
                    <Cell state={shownDayState(plan, dayLogState(store, plan, d, today, planDays))} />
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      )}
      <View style={styles.legend}>
        <Legend state="done" label={t('habitsHub.record.legendDone')} />
        <Legend state="partial" label={t('habitsHub.record.legendPartial')} />
        <Legend state="notDone" label={t('habitsHub.week.notDone')} />
        <Legend state="notAsked" label={t('habitsHub.record.legendEmpty')} />
        {heavy.size > 0 ? (
          <View style={styles.legendItem}>
            <Icon icon={CloudSun} size={14} tone="muted" />
            <Text variant="caption" tone="muted">
              {heavyWord}
            </Text>
          </View>
        ) : null}
        {hasUpcomingDay ? <Legend state="future" label={t('habitsHub.week.future')} /> : null}
      </View>
    </View>
  );
}

function Cell({ state }: { state: DayLogState }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const words: Partial<Record<DayLogState, string>> = {
    done: t('habitsHub.record.legendDone'),
    partial: t('habitsHub.record.legendPartial'),
    ask: t('habitsHub.week.notDone'),
    notDone: t('habitsHub.week.notDone'),
    markedNotDone: t('habitsHub.week.notDone'),
    excused: t('habitsHub.week.excused'),
    open: t('habitsHub.day.open'),
    future: t('habitsHub.week.future'),
  };
  const notDone = state === 'ask' || state === 'notDone' || state === 'markedNotDone';
  const notAsked = state === 'beforeStart' || state === 'archived' || state === 'notAsked';
  return (
    <View
      accessible
      accessibilityLabel={words[state] ?? t('habitsHub.record.legendEmpty')}
      style={[
        styles.cell,
        state === 'done' && styles.cellDone,
        state === 'partial' && styles.cellPartial,
        notDone && styles.cellNot,
        state === 'excused' && styles.cellExcused,
        notAsked && styles.cellNotAsked,
        state === 'future' && styles.cellUpcoming,
      ]}
    >
      {state === 'done' ? <Icon icon={Check} size={16} tone="inverse" strokeWidth={2.4} /> : null}
      {notDone ? <Icon icon={X} size={14} tone="muted" strokeWidth={2.2} /> : null}
      {notAsked ? <View style={styles.notAskedDot} /> : null}
      {state === 'excused' ? (
        <Text variant="caption" tone="muted">
          {t('habitsHub.record.excusedShort')}
        </Text>
      ) : null}
    </View>
  );
}

function Legend({ state, label }: { state: DayLogState; label: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.legendItem}>
      <View style={{ transform: [{ scale: 0.7 }] }}>
        <Cell state={state} />
      </View>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

// ── شهر ───────────────────────────────────────────────────────────────────────────────────────────────────────

function MonthPart({ onOpenDay }: { onOpenDay: (d: LocalDate) => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const hijriOffset = store.settings.hijriOffset;
  const showHijri = usePracticeStore((s) => s.prefs.showHijri);
  const catalog = usePracticeCatalog(locale);
  const { today, month, shiftMonth } = useHubDays();
  // The month rows start on the review day too, like the week strip and the week table (round 6 §2; web parity).
  const first = usePracticeStore((s) => reviewDayOf(s.store));
  const summary = useMonthPresence(today);
  const marks = usePresenceMarks(month, monthEnd(month), today);
  const heavy = useMemo(() => new Set(heavyDaysIn(store, month, monthEnd(month))), [store, month]);
  const split = useMemo(() => splitOccasions(catalog.data?.occasions ?? []), [catalog.data?.occasions]);
  const occasions = useMemo(() => occasionDates(split.other, month, monthEnd(month), hijriOffset), [split.other, month, hijriOffset]);
  const [adjusting, setAdjusting] = useState(false);
  const hijri = isHijriSupported();
  let todayHijri: string | null = null;
  if (hijri) {
    try {
      const h = toHijri(today, hijriOffset);
      todayHijri = locale === 'ar' ? formatHijriAr(today, hijriOffset) : `${h.day} ${t(`calendar.hijriMonths.${h.month}`)} ${h.year} ${t('calendar.hijriSuffix')}`;
    } catch {
      todayHijri = null;
    }
  }
  return (
    <View style={styles.section}>
      <PresenceMonth
        summary={summary}
        month={month}
        first={first}
        today={today}
        selected={null}
        showHijri={showHijri}
        marks={marks}
        heavy={heavy}
        occasions={occasions}
        onSelect={(d) => (d <= today ? onOpenDay(d) : undefined)}
        onShiftMonth={shiftMonth}
      />
      {split.weekly.length > 0 ? (
        <View style={styles.weekly}>
          {split.weekly.map((o) => {
            const days = o.rule.kind === 'weekdays' ? o.rule.days : [0, 1, 2, 3, 4, 5, 6];
            const label = weeklyLabel(days, locale, (d) => t(`practice.weekdays.${d}`));
            return (
              <Pressable
                key={o.key}
                onPress={() => router.push(`/good-deeds/${o.deed}`)}
                accessibilityRole="link"
                accessibilityLabel={`${label}: ${pick(o, 'title', locale)}`}
                style={({ pressed }) => [styles.weeklyItem, pressed && styles.pressed]}
              >
                <Icon icon={Sparkles} size={14} tone="link" />
                <Text variant="small" weight="medium">
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {hijri ? (
        <View style={styles.streakRow}>
          <Text variant="small" tone="muted" style={styles.grow}>
            {todayHijri ? t('calendar.todayHijri', { date: todayHijri }) : ''}
          </Text>
          <IconButton icon={CalendarCog} label={t('calendar.offset')} onPress={() => setAdjusting(true)} />
        </View>
      ) : null}
      <Text variant="caption" tone="muted">
        {t('habitsHub.record.monthHint')}
      </Text>
      <BottomSheet visible={adjusting} title={t('calendar.offset')} onClose={() => setAdjusting(false)}>
        <Wrap>
          {OFFSETS.map((v) => (
            <Chip
              key={v}
              label={v > 0 ? `⁦+${v}⁩` : v < 0 ? `⁦${v}⁩` : '0'}
              selected={hijriOffset === v}
              onPress={() => {
                setStore((s) => updateSettings(s, { hijriOffset: v }));
                toast(t('habitsTab.record.offsetSaved'));
              }}
            />
          ))}
        </Wrap>
        <Text variant="small" tone="muted">
          {t('calendar.offsetHint')}
        </Text>
        <Button label={t('common.done')} onPress={() => setAdjusting(false)} size="lg" />
      </BottomSheet>
    </View>
  );
}
