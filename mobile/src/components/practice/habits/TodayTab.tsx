/**
 * «عاداتي › اليوم» (owner round 6, §2; C-02a, C-01r, C-01j, C-01a, C-01b; the reference's layout, our kit), top to
 * bottom:
 * 1. the week strip (from the review day; a past day opens its details and asks, `DaySheet`);
 * 2. the day's title (Hijri and the next prayer under it) with «حال يومي» and the ONE «أضف»;
 * 3. on a hard day the gentle line «سامح نفسك اليوم، وأدِّ القدر الأدنى» (the habits then ask their minimum);
 * 4. the groups «الفرائض · عادات اليوم · الأعمال الدورية» right under the title: a badge row picks one on a phone, so
 *    no group needs scrolling to reach; from {@link SIDE_BY_SIDE_WIDTH} they show side by side. «عادات اليوم» opens
 *    with «هل فعلتها؟» for the past days still in the ask window (practice-core `pendingAsks`: فعلتها / لم أفعل), then
 *    the habits by part of the day (الصباح / النهار / المساء, hub-view `dayPartOf`) with the inline counter; «عوّضها» or «صلّحها» only on a row with a missed day;
 *    «قضاء الفوائت» is inside «الفرائض»;
 * 5. ONE heart card (practice-core `heartSlot`), as in the reference (after the day's list);
 * 6. one collapsed «المزيد لليوم» and the widget line. No «صحبتك»: «صحبة» is not shown for now (owner 2026-12-11).
 * It is «عاداتي › الكل»; `FardGroup` is also the top of «فرائضي» (LayoutTabs.tsx).
 */

import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CalendarClock, ChevronDown, ChevronUp, Leaf, ListChecks, Plus, Repeat } from 'lucide-react-native';
import {
  activePrograms,
  addDays,
  answerDidIt,
  answerDidNot,
  dayLogState,
  dayStateOn,
  didItBox,
  FARD_LABELS,
  fardAskedOn,
  fardEnabled,
  isPaused,
  isPeopleRight,
  clearSlips,
  isSlipsPlan,
  logForDay,
  logSlips,
  madeUpOn,
  makeUpOffer,
  missedDayBefore,
  methodConfig,
  nextPrayer,
  nextPrayerLine,
  pendingAsks,
  prayerLookup,
  qadaProgress,
  resolveHomeSections,
  setFardTracking,
  unloggedDays,
  updatePlan,
  type HabitItem,
  type LocalDate,
  type Plan,
} from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { safeHijri, shortDayTitle } from '@/lib/practice/calendar-grid';
import { nowTime } from '@/lib/practice/format';
import { mendState, showsMend } from '@/lib/practice/habits-view';
import { byBand, dayPartOf, dayStateLightenKey, dayStateLineKey, SIDE_BY_SIDE_WIDTH, TODAY_GROUPS, type TodayGroup } from '@/lib/practice/hub-view';
import { currentPrayerLookup } from '@/lib/practice/prayer';
import { isSilentAct } from '@/lib/practice/reminder-interval';
import { today as todayFn, usePracticeStore } from '@/lib/practice/practice-store';
import { habitFor } from '@/lib/practice/reminders';
import { useAgendaActions, useAgendaRows, useDateNames, useDayAgenda, useOffDayHabits, usePlanDays } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import type { AgendaRowModel } from '@/lib/practice/wird';
import { HabitFixSheet } from '@/components/practice/HabitFixSheet';
import { MakeUpAction, useMakeUpOffers } from '@/components/practice/MakeUp';
import { PeopleRightChoice } from '@/components/practice/PeopleRights';
import { DayState } from '@/components/practice/hub/DayState';
import { HeartSlotCard, planTitleOf } from '@/components/practice/hub/HeartCards';
import { DayMessageCard } from '@/components/practice/hub/SelfMessageCards';
import { TallySection, WeekBranchCard } from '@/components/practice/hub/KnowledgeCards';
import { CheckControl, OccasionRow, ProgramRow } from '@/components/practice/hub/AgendaRows';
import { TodayList } from '@/components/practice/hub/TodayList';
import { AfterLog } from '@/components/practice/log-moment/AfterLog';
import { radius, space, useStyles, type Theme } from '@/theme';
import { BottomSheet, Button, ForwardArrow, Icon, ListRow, Notice, SectionDivider, SectionHeader, Text, TextLink, toast } from '@/ui';
import { TourTarget } from '@/components/tour/TourTarget';
import { useTourStore } from '@/lib/tour/tour-store';
import { WidgetIntroLine } from '@/widget/WidgetIntro';
import { DaySheet } from './DaySheet';
import { FardSection } from './FardSection';
import { QadaRing } from './QadaRing';
import { MethodNotices } from './MethodNotices';
import { SlipCounter, SlipsRow, TodayHabitRow } from './TodayRows';
import { useNow } from './use-now';
import { WeekStrip } from './WeekStrip';

const makeStyles = (t: Theme) => ({
  root: { gap: space['2xl'] },
  tight: { gap: space.xs },
  head: { gap: 2 },
  top: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  title: { flex: 1, minWidth: 0 },
  groups: { gap: space.lg },
  columns: { flexDirection: 'row' as const, gap: space['2xl'], alignItems: 'flex-start' as const },
  group: { gap: space.md },
  /** Shares the row's width; in a stack a basis of 0 lets a group's rows run over the next one. */
  column: { flex: 1, minWidth: 0 },
  band: { gap: 2 },
  bandTitle: { paddingTop: space.sm },
  asks: { gap: space.sm },
  ask: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xs },
  askText: { flex: 1 },
  rightAsk: { gap: space.xs, paddingVertical: space.sm },
  toggle: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.sm,
    minHeight: 48,
    paddingHorizontal: space.xs,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  togglePressed: { backgroundColor: t.colors.accent, borderRadius: radius.control },
  toggleText: { flex: 1 },
  more: { gap: space.lg, paddingTop: space.md },
  qada: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md, paddingVertical: space.sm },
  qadaText: { flex: 1, minWidth: 0, gap: 2 },
});

export function TodayTab({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { width } = useWindowDimensions();
  const wide = width >= SIDE_BY_SIDE_WIDTH;
  const store = usePracticeStore((s) => s.store);
  const [openDay, setOpenDay] = useState<LocalDate | null>(null);
  const day = dayStateOn(store, today);
  // A day of a legal bar asks no prayer: the group is not shown, and «فرائضي» carries its message.
  const groups = TODAY_GROUPS.filter((key) => key !== 'fard' || day.state !== 'shari');
  const lineKey = dayStateLineKey(day);
  const lightenKey = dayStateLightenKey(day, activePrograms(store.programs).length > 0);
  const model = useTodayModel(today);
  const startTour = useTourStore((s) => s.start);

  const groupView = (key: TodayGroup) =>
    key === 'fard' ? <FardGroup today={today} /> : key === 'habits' ? <HabitsGroup today={today} model={model} /> : <PeriodicGroup today={today} model={model} />;

  return (
    <View style={styles.root}>
      <TourTarget step="week">
        <WeekStrip today={today} onOpenDay={setOpenDay} />
      </TourTarget>
      <View style={styles.tight}>
        <TitleRow today={today} />
        {lineKey ? (
          <Notice icon={Leaf}>
            {lightenKey ? `${t(lineKey)}\n${t(lightenKey)}` : t(lineKey)}
          </Notice>
        ) : null}
        <DayMessageCard today={today} />
        <MethodNotices today={today} />
      </View>
      {/* Every group on screen, side by side when wide and one after the other on a phone: the tabs above already name
          each kind, so a segment row here repeated them (round 9 د21, ت-12). */}
      <View style={wide ? styles.columns : styles.groups}>
        {groups.map((key) => (
          <View key={key} style={[styles.group, wide && styles.column]}>
            <Text variant="title" accessibilityRole="header">
              {t(`habitsHub.today.groups.${key}`)}
            </Text>
            {groupView(key)}
          </View>
        ))}
      </View>

      <HeartSlotCard today={today} />
      {store.plans.length > 0 ? <MoreForToday today={today} /> : null}
      <WidgetIntroLine />
      <TextLink label={t('habitsTour.replay')} onPress={startTour} muted />
      <DaySheet date={openDay} onClose={() => setOpenDay(null)} />
    </View>
  );
}

interface TodayModel {
  habitRows: AgendaRowModel[];
  offDayRows: AgendaRowModel[];
  periodicRows: AgendaRowModel[];
  actions: ReturnType<typeof useAgendaActions>;
}

/**
 * Today's agenda split into habits (with the private check-in and the occasion) and the periodic acts due. An act
 * saved «بلا تذكير» is never due (reminder-interval.ts `isSilentAct`).
 */
function useTodayModel(today: LocalDate): TodayModel {
  const locale = useUiLocale();
  const habits = usePracticeCatalog(locale).data?.habits;
  const plans = usePracticeStore((s) => s.store.plans);
  const mutedActs = usePracticeStore((s) => s.prefs.mutedActs);
  const items = useDayAgenda(today);
  const rows = useAgendaRows(items, today, today);
  const offDayItems = useOffDayHabits(today);
  const offDay = useAgendaRows(offDayItems, today, today);
  const actions = useAgendaActions(today);
  return useMemo(() => {
    const isPeriodicPlan = (planId: string) => {
      const plan = plans.find((p) => p.id === planId);
      return plan ? plan.habitKey === 'custom-periodic' || habitFor(plan, habits ?? [])?.kind === 'periodic' : false;
    };
    const isPeriodicRow = (row: AgendaRowModel) => row.kind === 'relative' || (row.kind === 'habit' && isPeriodicPlan(row.item.planId));
    const isSilentRow = (row: AgendaRowModel) => {
      if (row.kind !== 'habit') return false;
      const plan = plans.find((p) => p.id === row.item.planId);
      return plan ? isSilentAct(plan, mutedActs) : false;
    };
    return {
      habitRows: rows.filter((r) => !isPeriodicRow(r)),
      offDayRows: offDay.filter((r) => !isPeriodicRow(r)),
      periodicRows: rows.filter((r) => isPeriodicRow(r) && !isSilentRow(r)),
      actions,
    };
  }, [rows, offDay, plans, habits, actions, mutedActs]);
}

/** The date, the Hijri date and the next prayer; «حال يومي» and the one «أضف» on its line. */
function TitleRow({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const names = useDateNames();
  const hijriOffset = usePracticeStore((s) => s.store.settings.hijriOffset);
  const showHijri = usePracticeStore((s) => s.prefs.showHijri);
  const hasCity = usePracticeStore((s) => s.prefs.prayer !== null);
  usePracticeStore((s) => s.prefs.prayerCache);
  const now = useNow();
  const prayerLine = useMemo(() => {
    if (!hasCity) return null;
    const lookup = currentPrayerLookup();
    const times = lookup(today);
    if (!times) return null;
    try {
      return nextPrayerLine(nextPrayer(times, nowTime(now), lookup(addDays(today, 1))), locale);
    } catch {
      return null;
    }
  }, [hasCity, today, now, locale]);
  const hijri = showHijri ? safeHijri(today, hijriOffset) : null;
  const sub = [hijri ? `${hijri.day} ${names.hijriMonth(hijri.month)} ${hijri.year}` : null, prayerLine].filter(Boolean).join(' · ');
  return (
    <View style={styles.head}>
      <View style={styles.top}>
        <Text variant="title" accessibilityRole="header" style={styles.title}>
          {shortDayTitle(today, names)}
        </Text>
        <DayState today={today} />
        <TourTarget step="add">
          <Button label={t('practice.hub.add')} icon={Plus} onPress={() => router.push('/practice/add')} variant="solid" size="sm" accessibilityLabel={t('practice.addHabit')} />
        </TourTarget>
      </View>
      {sub ? (
        <Text variant="small" tone="muted">
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * «املأ الأيام الفائتة» (owner round 8, in place of the «هل فعلتها؟» card): one button, shown while a recent asked day
 * of a habit has no log, opens a sheet listing those days (`planId` keeps one habit's). One «فعلتها» box per row (owner
 * 2026-12-21): ticking logs the day, unticking marks «لم أفعل». An answered row stays while the sheet is open, so a
 * wrong tick can be undone. Until filled the day counts as «لم تتم»; after the method's `graceDays` it cannot be filled.
 * Over the button, the days left for the day whose time ends first (owner round 10, practice-core `unloggedDays`).
 */
export function PendingAsks({ today, planId: only }: { today: LocalDate; planId?: string }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const names = useDateNames();
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const habits = usePracticeCatalog(locale).data?.habits ?? [];
  const planDays = usePlanDays();
  const [isOpen, setIsOpen] = useState(false);
  const [answered, setAnswered] = useState<{ planId: string; date: LocalDate }[]>([]);
  const askOptions = useMemo(() => ({ ...planDays, isPeriodicAct: (p: Plan) => habitFor(p, habits)?.kind === 'periodic' }), [planDays, habits]);
  const mine = useCallback((a: { planId: string }) => only === undefined || a.planId === only, [only]);
  const unanswered = useMemo(() => pendingAsks(store, today, askOptions).filter(mine).length, [store, today, askOptions, mine]);
  const nextToClose = useMemo(
    () => unloggedDays(store, today, askOptions).find((day) => only === undefined || day.planIds.includes(only)),
    [store, today, askOptions, only],
  );
  const asks = useMemo(() => pendingAsks(store, today, { ...askOptions, keep: answered }).filter(mine), [store, today, askOptions, answered, mine]);
  const keepAnswered = useCallback(
    (planId: string, date: LocalDate) => setAnswered((rows) => (rows.some((r) => r.planId === planId && r.date === date) ? rows : [...rows, { planId, date }])),
    [],
  );
  const toggle = useCallback(
    (planId: string, date: LocalDate, did: boolean) => {
      setStore((s) => updatePlan(s, planId, (p) => (did ? answerDidIt(s, p, date, todayFn()) : answerDidNot(p, date, todayFn()))));
      keepAnswered(planId, date);
      toast(did ? t('habitsHub.day.didToast') : t('habitsHub.day.didNotToast'));
    },
    [setStore, t, keepAnswered],
  );
  /** «منهجية الزلّات»: a past day of a habit of slips is answered by its count (null takes it back). */
  const enterSlips = useCallback(
    (planId: string, date: LocalDate, slips: number | null) => {
      setStore((s) => updatePlan(s, planId, (p) => (slips === null ? clearSlips(p, date) : logSlips(p, date, slips, todayFn()))));
      keepAnswered(planId, date);
    },
    [setStore, keepAnswered],
  );
  const close = useCallback(() => {
    setIsOpen(false);
    setAnswered([]);
  }, []);
  if (asks.length === 0 && !isOpen) return null;
  const yesterday = addDays(today, -1);
  return (
    <View style={styles.asks}>
      {nextToClose ? <Text variant="small">{t('habitsHub.ask.left', { count: nextToClose.daysLeft })}</Text> : null}
      <Button
        label={unanswered > 0 ? t('habitsHub.ask.openCount', { n: unanswered }) : t('habitsHub.ask.open')}
        icon={CalendarClock}
        variant="outline"
        onPress={() => setIsOpen(true)}
      />
      {isOpen ? (
        <BottomSheet visible title={t('habitsHub.ask.title')} onClose={close} footer={<Button label={t('habitsHub.ask.close')} variant="outline" size="lg" onPress={close} />}>
          <View style={styles.asks}>
            <Text tone="muted">{t('habitsHub.ask.note', { days: t('habitsHub.ask.days', { count: methodConfig().graceDays }) })}</Text>
            {asks.length === 0 ? <Text>{t('habitsHub.ask.allFilled')}</Text> : null}
            {asks.map(({ planId, date }) => {
              const plan = store.plans.find((p) => p.id === planId);
              if (!plan) return null;
              const title = planTitleOf(plan, habits, locale);
              const when = date === yesterday ? t('habitsHub.ask.yesterday') : shortDayTitle(date, names);
              const box = didItBox(dayLogState(store, plan, date, today, planDays), date, today);
              if (box === null) return null;
              const name = (
                <Text variant="body" style={isPeopleRight(plan) ? undefined : styles.askText}>
                  {title}
                  <Text variant="small" tone="muted">{` · ${when}`}</Text>
                </Text>
              );
              if (isPeopleRight(plan)) {
                return (
                  <View key={`${planId}|${date}`} style={styles.rightAsk}>
                    {name}
                    <PeopleRightChoice plan={plan} title={`${title} · ${when}`} date={date} today={today} onAnswer={() => keepAnswered(planId, date)} />
                  </View>
                );
              }
              return (
                <View key={`${planId}|${date}`} style={styles.ask}>
                  {isSlipsPlan(plan) ? (
                    <CheckControl
                      label={`${t(plan.slips?.[date] ? 'habitsHub.ask.entered' : 'habitsHub.ask.noSlip')}: ${title} · ${when}`}
                      checked={plan.slips?.[date] !== undefined}
                      disabled={false}
                      onPress={() => enterSlips(planId, date, plan.slips?.[date] !== undefined ? null : 0)}
                    />
                  ) : (
                    <CheckControl
                      label={`${t('habitsHub.ask.did')}: ${title} · ${when}`}
                      checked={box === true}
                      partial={box === 'mixed'}
                      disabled={false}
                      onPress={() => toggle(planId, date, box !== true)}
                    />
                  )}
                  {name}
                  {isSlipsPlan(plan) ? <SlipCounter slips={plan.slips?.[date]} title={title} onCount={(n) => enterSlips(planId, date, n)} /> : null}
                </View>
              );
            })}
          </View>
        </BottomSheet>
      ) : null}
    </View>
  );
}

/** «عادات اليوم»: banded by the time of day, the occasion line first, then the private check-in, then off days. */
function HabitsGroup({ today, model }: { today: LocalDate; model: TodayModel }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const habits = usePracticeCatalog(locale).data?.habits ?? [];
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const heart = usePracticeStore((s) => s.heart);
  const prayerCache = usePracticeStore((s) => s.prefs.prayerCache);
  const prayerCity = usePracticeStore((s) => s.prefs.prayer);
  const planDays = usePlanDays();
  const { actions } = model;
  const [fixing, setFixing] = useState<string | null>(null);
  const [offOpen, setOffOpen] = useState(false);
  const fixPlan = store.plans.find((p) => p.id === fixing);
  const makeUps = useMakeUpOffers(store.plans, today);

  const mendFor = useMemo(() => {
    const out = new Map<string, boolean>();
    // C-01j: a missed day is asked first («هل فعلتها؟»); «صلّحها» shows only once no day of the habit waits for an answer.
    const asking = new Set(pendingAsks(store, today, { ...planDays, isPeriodicAct: (p) => habitFor(p, habits)?.kind === 'periodic' }).map((a) => a.planId));
    for (const plan of store.plans) {
      if (asking.has(plan.id)) {
        out.set(plan.id, false);
        continue;
      }
      const state = mendState({
        offer: makeUpOffer(store, plan, today, { ...planDays, heart }),
        missedYesterday: missedDayBefore(store, plan, today, planDays),
        doneToday: plan.log[today] ?? 0,
        paused: isPaused(plan),
      });
      // One way back on a row: the habit's own «عوّضها» comes before the steps, is one of them after two missed days, and
      // once yesterday is answered the row asks for nothing more.
      const isAnswered = makeUps.has(plan.id) || madeUpOn(plan, addDays(today, -1)) !== null;
      out.set(plan.id, showsMend(state) && !(state === 'steps' && isAnswered));
    }
    return out;
  }, [store, today, planDays, heart, habits, makeUps]);

  const addOne = useCallback(
    (item: HabitItem) => setStore((s) => updatePlan(s, item.planId, (p) => logForDay(p, today, 1, todayFn()))),
    [setStore, today],
  );

  const isHabitRow = (r: AgendaRowModel): r is Extract<AgendaRowModel, { kind: 'habit' }> => r.kind === 'habit';
  // A habit not asked today that can still be made up stands with today's, not in the collapsed row.
  const offDayRows = model.offDayRows.filter(isHabitRow);
  const habitRows = [...model.habitRows.filter(isHabitRow), ...offDayRows.filter((r) => makeUps.has(r.item.planId))];
  const restRows = offDayRows.filter((r) => !makeUps.has(r.item.planId));
  const occasions = model.habitRows.filter((r): r is Extract<AgendaRowModel, { kind: 'occasion' }> => r.kind === 'occasion');
  const program = model.habitRows.find((r): r is Extract<AgendaRowModel, { kind: 'program' }> => r.kind === 'program');
  const planOf = (planId: string) => store.plans.find((p) => p.id === planId);
  const prayer = prayerLookup(prayerCache, prayerCity)(today);
  const bands = byBand(habitRows, (row) => {
    const plan = planOf(row.item.planId);
    return plan ? dayPartOf(plan, prayer) : 'during';
  });
  const undoFor = (planId: string) =>
    actions.lastLog && actions.lastLog.kind === 'habit' && actions.lastLog.planId === planId && actions.lastLog.date === today
      ? actions.lastLog.cleared
        ? ('cleared' as const)
        : ('logged' as const)
      : null;

  const firstRowKey = bands[0]?.items[0]?.key;
  const renderHabit = (row: Extract<AgendaRowModel, { kind: 'habit' }>, last: boolean) => {
    const plan = planOf(row.item.planId);
    const offer = makeUps.get(row.item.planId);
    const hasFix = mendFor.get(row.item.planId) === true;
    const makeUp = plan && offer && !hasFix ? <MakeUpAction plan={plan} offer={offer} title={row.title} today={today} /> : undefined;
    if (plan && isSlipsPlan(plan)) {
      return <SlipsRow key={row.key} plan={plan} title={row.title} today={today} last={last} makeUp={makeUp} />;
    }
    const habitRow = (
      <TodayHabitRow
        key={row.key}
        item={row.item}
        unit={plan?.unit ?? 'times'}
        rakah={plan ? habitFor(plan, habits)?.rakah : undefined}
        title={row.title}
        meta={row.meta}
        canLog
        last={last}
        undo={undoFor(row.item.planId)}
        onToggle={actions.toggleHabit}
        onAddOne={addOne}
        onUndo={actions.undo}
        onMinimum={row.canMinimum ? actions.logMinimum : undefined}
        makeUp={makeUp}
        onFix={hasFix ? (item) => setFixing(item.planId) : undefined}
        afterLog={<AfterLog planId={row.item.planId} today={today} returned={actions.returned} />}
      />
    );
    // «جولة عاداتي» points at the day's first habit.
    return row.key === firstRowKey ? (
      <TourTarget key={row.key} step="today">
        {habitRow}
      </TourTarget>
    ) : (
      habitRow
    );
  };

  return (
    <View style={styles.tight}>
      <PendingAsks today={today} />
      {occasions.map((o) => (
        <OccasionRow key={o.key} title={o.title} deed={o.deed} />
      ))}
      {habitRows.length === 0 && !program ? (
        <View style={styles.tight}>
          <Text variant="body" tone="muted">
            {store.plans.length === 0 ? t('habitsHub.today.noHabits') : t('practice.wird.empty')}
          </Text>
          {store.plans.length === 0 ? <Button label={t('practice.addHabit')} icon={Plus} variant="outline" onPress={() => router.push('/practice/add')} /> : null}
        </View>
      ) : null}
      {bands.map(({ band, items }) => (
        <View key={band} style={styles.band}>
          <Text variant="small" tone="muted" style={styles.bandTitle}>
            {t(`homeLayout.dayParts.${band}`)}
          </Text>
          {items.map((row, i) => renderHabit(row, i === items.length - 1))}
        </View>
      ))}
      {program ? <ProgramRow done={program.done} meta={program.meta} /> : null}
      {restRows.length > 0 ? (
        <View>
          <Pressable
            onPress={() => setOffOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: offOpen }}
            style={({ pressed }) => [styles.toggle, pressed && styles.togglePressed]}
          >
            <Text variant="small" weight="medium" tone="muted" style={styles.toggleText}>
              {t('practice.wird.notDueToday', { count: restRows.length })}
            </Text>
            <Icon icon={offOpen ? ChevronUp : ChevronDown} size={18} tone="muted" />
          </Pressable>
          {offOpen
            ? restRows.map((row, i, all) => renderHabit(row, i === all.length - 1))
            : null}
        </View>
      ) : null}
      <HabitFixSheet
        visible={fixPlan !== undefined}
        onClose={() => setFixing(null)}
        plan={fixPlan}
        habit={fixPlan ? habitFor(fixPlan, habits) : undefined}
        title={fixPlan ? planTitleOf(fixPlan, habits, locale) : ''}
        today={today}
      />
    </View>
  );
}

interface IFardGroupProps {
  today: LocalDate;
  /** «قضاء الفوائت» under the prayers; «فرائضي» shows it as its own section (QadaSections.tsx). */
  showQada?: boolean;
}

/**
 * «الفرائض»: the five prayers when tracked and asked today (or the switch to track them), then «قضاء الفوائت». A day of a
 * legal bar asks none of it, so neither screen draws the group then.
 */
export function FardGroup({ today, showQada = true }: IFardGroupProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const locale = useUiLocale();
  const progress = qadaProgress(store, today);
  return (
    <View style={styles.groups}>
      {fardEnabled(store) ? (
        fardAskedOn(store, today) ? <FardSection today={today} /> : null
      ) : (
        <SectionHeader
          title={FARD_LABELS[locale].title}
          lead={t('habitsHub.fard.offLine')}
          action={
            <Button
              label={t('habitsHub.fard.on')}
              icon={ListChecks}
              variant="outline"
              onPress={() => {
                setStore((s) => setFardTracking(s, true));
                toast(t('habitsTab.add.fardToast'));
              }}
            />
          }
        />
      )}
      {showQada ? <SectionDivider /> : null}
      {!showQada ? null : progress ? (
        <Pressable onPress={() => router.push('/practice/qada')} accessibilityRole="button" style={({ pressed }) => [styles.qada, pressed && styles.togglePressed]}>
          <QadaRing done={progress.doneTotal} owed={progress.owedTotal} size={64} label={t('habitsHub.qada.ringLabel', { done: progress.doneTotal, owed: progress.owedTotal })} />
          <View style={styles.qadaText}>
            <Text variant="body" weight="medium">
              {t('habitsHub.qada.title')}
            </Text>
            <Text variant="small" tone="muted">
              {t('habitsHub.qada.todayLine', { done: progress.today, pace: progress.perDay })}
            </Text>
          </View>
          <ForwardArrow size={16} tone="muted" />
        </Pressable>
      ) : (
        <ListRow icon={Repeat} title={t('habitsHub.qada.title')} hint={t('habitsHub.qada.entryHint')} chevron last onPress={() => router.push('/practice/qada')} />
      )}
    </View>
  );
}

/** «الأعمال الدورية» due today or overdue, loggable; the whole list is in its tab. */
function PeriodicGroup({ today, model }: { today: LocalDate; model: TodayModel }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { actions } = model;
  return (
    <View style={styles.tight}>
      {model.periodicRows.length > 0 ? (
        <TodayList
          date={today}
          today={today}
          rows={model.periodicRows}
          offDayRows={[]}
          canLog
          lastLog={actions.lastLog}
          onToggleHabit={actions.toggleHabit}
          onToggleRelative={actions.toggleRelative}
          onUndo={actions.undo}
        />
      ) : (
        <Text variant="body" tone="muted">
          {t('habitsHub.today.noPeriodic')}
        </Text>
      )}
      <Button label={t('habitsHub.today.allPeriodic')} variant="ghost" size="sm" arrow onPress={() => router.setParams({ tab: 'periodic' })} />
    </View>
  );
}

/** «المزيد لليوم»: one collapsed row with «شعبة الأسبوع» (when shown on home) and «حصيلتي». */
function MoreForToday({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const homeSections = usePracticeStore((s) => s.store.settings.homeSections);
  const weekBranch = resolveHomeSections(homeSections).some((s) => s.key === 'week-branch' && s.visible);
  return (
    <View>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.toggle, pressed && styles.togglePressed]}
      >
        <Text variant="body" weight="medium" style={styles.toggleText}>
          {t('habitsTab.wird.moreToday')}
        </Text>
        <Icon icon={open ? ChevronUp : ChevronDown} size={18} tone="muted" />
      </Pressable>
      {open ? (
        <View style={styles.more}>
          {weekBranch ? <WeekBranchCard today={today} /> : null}
          <TallySection today={today} />
        </View>
      ) : null}
    </View>
  );
}
