'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  isDayEditable,
  logForDay,
  logMinimum,
  makeUpOffer,
  methodConfig,
  minimumMet,
  minimumToLog,
  returnAfterGap,
  updatePlan,
  type HabitItem,
  type HeartData,
  type Plan,
  type PlanDayOptions,
  type Store,
  clearSlips,
  isPeopleRight,
  isSlipsPlan,
  logSlips,
} from '@thekra/practice-core';
import { Link } from '@/i18n/navigation';
import { formatDigits } from '@/lib/format/digits';
import { updateStore } from '@/lib/practice/local-store';
import type { MissedDay } from '@/lib/practice/make-up';
import { dayPartOf, groupByDayPart } from '@/lib/practice/day-parts';
import { habitOf } from '@/lib/practice/plans';
import type { TaskItem, WirdDay } from '@/lib/practice/wird';
import type { PracticeHabit, ScheduleBasis } from '@/lib/types/practice';
import { cn } from '@/lib/utils';
import { useAgendaActions } from '../../hooks/useAgendaActions';
import { RightRow } from '../wird/PeopleRight';
import { HabitRow, OccasionLine, ProgramRow, RelativeRow, SlipsRow } from './AgendaRows';
import { AfterLog, type HubReturn } from './AfterLog';
import { StoryLine } from './KnowledgeCards';

interface TodayListProps {
  /** «اليوم», or the title of a day picked in «سجلّي». */
  title: string;
  store: Store;
  date: string;
  today: string;
  day: WirdDay;
  habits: ReadonlyMap<string, PracticeHabit>;
  occasionBasis: ReadonlyMap<string, ScheduleBasis>;
  /** «أضف عادة» under the empty line (on «ورد اليوم» only). */
  canAdd?: boolean;
  /** Under the list (the «يومي ثقيل» toggle). */
  footer?: ReactNode;
  /** With the heart data and the plans' days, today's rows offer «صلّحها» after two missed days (F-08 a). */
  heart?: HeartData | null;
  planDays?: PlanDayOptions;
  /** What a habit's last missed day still has (`useMissedDay`): today's rows offer it. */
  missedDayOf?: (plan: Plan) => MissedDay | null;
  /** A second list of the same day (the periodic acts due): no «تمّ» line or story of its own. */
  secondary?: boolean;
  /** Round 6 (reference «اليوم»): the habits under «بداية اليوم · خلال اليوم · ختام اليوم» by their first reminder. */
  dayParts?: boolean;
  /** The title is shown by the parent (a group switcher): kept for screen readers only. */
  hideTitle?: boolean;
}

/**
 * A day's list: «اليوم» on «ورد اليوم», or a day picked in «سجلّي». The day's sunnah occasion as one compact line, then
 * one row per task (habits asked that day, relatives due, the generic private check-in) with a round tick and an
 * inline undo; done rows sink to the bottom, dimmed. Habits the day does not ask for sit behind ONE collapsed row
 * «ليست مطلوبة اليوم (n)», still loggable and never counted as missed. Logging works while the day can be
 * edited (practice-core `isDayEditable`).
 */
export function TodayList({
  title,
  store,
  date,
  today,
  day,
  habits,
  occasionBasis,
  canAdd = false,
  footer,
  heart = null,
  planDays,
  missedDayOf,
  secondary = false,
  dayParts,
  hideTitle = false,
}: TodayListProps) {
  const t = useTranslations('practice.wird');
  const tParts = useTranslations('practice.todayTab.parts');
  const tDay = useTranslations('practice.hub.day');
  const headingId = useId();
  const noteId = useId();
  const offDayId = useId();
  const [offDayOpen, setOffDayOpen] = useState(false);
  const [returned, setReturned] = useState<HubReturn | null>(null);
  const { lastKey, lastCleared, toggleHabit, toggleRelative, undoLast } = useAgendaActions();
  const isLoggable = isDayEditable(date, today);
  const isToday = date === today;
  const tasks = [...day.open, ...day.done];
  // A habit not asked today that can still be made up stands with today's, not in the collapsed row.
  const canMakeUp = (item: HabitItem) => {
    const plan = isToday ? store.plans.find((p) => p.id === item.planId) : undefined;
    return plan ? (missedDayOf?.(plan) ?? null) !== null : false;
  };
  const makeUpRows = day.offDay.filter(canMakeUp);
  const offDay = day.offDay.filter((item) => !canMakeUp(item));
  const isComplete = tasks.length > 0 && day.open.length === 0;

  const undoOf = (key: string) => (lastKey === key ? (lastCleared ? 'cleared' : 'logged') : null);

  /** Before a log on a day with nothing yet: whether it returns to the habit after a gap («ترحيب حين تعود»). */
  function noteReturn(item: HabitItem, plan: Plan) {
    const from = isToday && item.done === 0 ? returnAfterGap(store, plan, date, planDays) : null;
    setReturned(from ? { planId: plan.id, date, from } : null);
  }

  function habitRow(item: HabitItem) {
    const plan = store.plans.find((p) => p.id === item.planId);
    if (!plan) return null;
    const missed = isToday ? (missedDayOf?.(plan) ?? null) : null;
    if (isPeopleRight(plan)) {
      return <RightRow key={`habit-${item.planId}`} plan={plan} habit={habitOf(plan, habits)} date={date} today={today} isEnabled={isLoggable} habits={habits} />;
    }
    if (isSlipsPlan(plan)) {
      return (
        <SlipsRow
          key={`habit-${item.planId}`}
          item={item}
          plan={plan}
          habit={habitOf(plan, habits)}
          date={date}
          isEnabled={isLoggable}
          disabledNoteId={noteId}
          onToggle={() => updateStore((s) => updatePlan(s, plan.id, (p) => (p.slips?.[date] !== undefined ? clearSlips(p, date) : logSlips(p, date, 0, today))))}
          onCount={(slips) => updateStore((s) => updatePlan(s, plan.id, (p) => logSlips(p, date, slips, today)))}
          today={isToday ? today : undefined}
          habits={habits}
          missed={missed}
        />
      );
    }
    return (
      <HabitRow
        key={`habit-${item.planId}`}
        item={item}
        plan={plan}
        habit={habitOf(plan, habits)}
        isEnabled={isLoggable}
        disabledNoteId={noteId}
        undo={undoOf(`habit:${item.planId}:${date}`)}
        onToggle={() => {
          if (!item.complete) noteReturn(item, plan);
          toggleHabit(item, date, today);
        }}
        onUndo={undoLast}
        minimumMet={minimumMet(plan, date)}
        today={isToday ? today : undefined}
        habits={habits}
        missed={missed}
        makeUp={isToday && heart ? makeUpOffer(store, plan, today, { ...planDays, heart }) : null}
        onAddOne={() => updateStore((s) => updatePlan(s, plan.id, (p) => logForDay(p, date, 1, today)))}
        afterLog={isToday ? <AfterLog plan={plan} habit={habitOf(plan, habits)} today={today} returned={returned} /> : null}
        onMinimum={
          !item.complete && minimumToLog(plan, date) !== null
            ? () => {
                noteReturn(item, plan);
                updateStore((s) => updatePlan(s, plan.id, (p) => logMinimum(p, date, today)));
              }
            : undefined
        }
      />
    );
  }

  function taskRow(item: TaskItem) {
    switch (item.kind) {
      case 'habit':
        return habitRow(item);
      case 'relative': {
        const relative = store.relatives.find((r) => r.id === item.relativeId);
        if (!relative) return null;
        return (
          <RelativeRow
            key={`relative-${item.relativeId}`}
            item={item}
            relative={relative}
            isEnabled={isLoggable}
            disabledNoteId={noteId}
            undo={undoOf(`relative:${item.relativeId}:${date}`)}
            onToggle={() => toggleRelative(item, date)}
            onUndo={undoLast}
          />
        );
      }
      case 'program':
        return <ProgramRow key="program" item={item} isToday={isToday} />;
    }
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} tabIndex={-1} className={cn('scroll-mt-24 text-2xl font-medium focus:outline-none', hideTitle && 'sr-only')}>
        {title}
      </h2>

      {!isLoggable && (tasks.length > 0 || day.offDay.length > 0) ? (
        <p id={noteId} className="text-sm leading-7 text-muted-foreground">
          {date > today ? tDay('future') : tDay('tooOld', { count: methodConfig().graceDays, n: formatDigits(methodConfig().graceDays) })}
        </p>
      ) : null}

      {day.occasions.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {day.occasions.map((item) => (
            <OccasionLine key={`occasion-${item.key}`} item={item} basis={occasionBasis.get(item.key)} />
          ))}
        </ul>
      ) : null}

      {tasks.length > 0 && dayParts ? (
        <PartedRows tasks={tasks} store={store} render={taskRow} partTitle={(part) => tParts(part)} />
      ) : tasks.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border border-b border-border" aria-label={title}>
          {day.open.map(taskRow)}
          {day.done.map(taskRow)}
        </ul>
      ) : (
        <div className="flex flex-col items-start gap-1">
          <p className="text-muted-foreground">{isToday ? t('empty') : tDay('empty')}</p>
          {canAdd ? (
            <Link href={{ pathname: '/practice', query: { add: '1' } }} className="outline-button button-wrap px-3 text-sm">
              {t('addHabit')}
            </Link>
          ) : null}
        </div>
      )}

      {makeUpRows.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border border-b border-border">{makeUpRows.map(habitRow)}</ul>
      ) : null}

      {offDay.length > 0 ? (
        <div className="flex flex-col">
          <button
            type="button"
            aria-expanded={offDayOpen}
            aria-controls={offDayId}
            onClick={() => setOffDayOpen((open) => !open)}
            className="flex min-h-11 items-center gap-2 rounded-xl px-2 text-start text-sm font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex-1">
              {t(isToday ? 'notDueToday' : 'notDueDay', { n: formatDigits(offDay.length) })}
            </span>
            <ChevronDown aria-hidden className={cn('size-4 transition-transform duration-150', offDayOpen && 'rotate-180')} />
          </button>
          <ul id={offDayId} hidden={!offDayOpen} className="flex flex-col divide-y divide-border border-b border-border">
            {offDay.map(habitRow)}
          </ul>
        </div>
      ) : null}

      {secondary ? null : (
        <p role="status" className="text-base leading-8 text-primary-text empty:hidden">
          {isComplete && !isToday ? tDay('completePast') : null}
        </p>
      )}
      {/* A small-deed nudge once «أقل ما يمكن» kept a habit today. */}
      {isToday && !secondary && store.plans.some((plan) => minimumMet(plan, date)) ? <StoryLine moment="smallDeed" compact /> : null}
      <p role="status" className="sr-only">
        {lastKey ? (lastCleared ? tDay('unlogged') : tDay('logged')) : null}
      </p>

      {footer}
    </section>
  );
}

/** The habits under their part of the day (open first in each), then the other rows (people, the private check-in). */
function PartedRows({
  tasks,
  store,
  render,
  partTitle,
}: {
  tasks: TaskItem[];
  store: Store;
  render: (item: TaskItem) => ReactNode;
  partTitle: (part: 'start' | 'during' | 'end') => string;
}) {
  const habitsOnly = tasks.filter((item): item is HabitItem => item.kind === 'habit');
  const others = tasks.filter((item) => item.kind !== 'habit');
  const groups = groupByDayPart(habitsOnly, (item) => {
    const plan = store.plans.find((p) => p.id === item.planId);
    return plan ? dayPartOf(plan) : 'during';
  });
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.part} className="flex flex-col gap-1">
          <h3 className="text-sm text-muted-foreground">{partTitle(group.part)}</h3>
          <ul className="flex flex-col divide-y divide-border border-b border-border" aria-label={partTitle(group.part)}>
            {[...group.items.filter((i) => !i.complete), ...group.items.filter((i) => i.complete)].map(render)}
          </ul>
        </div>
      ))}
      {others.length > 0 ? <ul className="flex flex-col divide-y divide-border border-b border-border">{others.map(render)}</ul> : null}
    </div>
  );
}
