'use client';

import { useMemo, type ReactNode } from 'react';
import { TitleRow } from '@/components/shared/kit/title-row';
import { CloudSun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { heavyDaysIn, monthSummary, presence, type DayPresence, type PlanDayOptions, type Store } from '@thekra/practice-core';
import { formatDigits } from '@/lib/format/digits';
import { computeOccasionDates, occasionsByDate } from '@/lib/practice/calendar';
import { firstOfMonth, lastOfMonth, type YearMonth } from '@/lib/practice/hub';
import { MONTH_DAYS } from '@/lib/practice/plans';
import type { PracticeOccasion } from '@/lib/types/practice';
import { MonthGrid } from './MonthGrid';
import { PresenceMark } from './PresenceMark';

interface HubMonthProps {
  store: Store;
  today: string;
  selected: string | null;
  month: YearMonth;
  occasions: readonly PracticeOccasion[] | undefined;
  /** Which days each plan asks for (its rule, else the catalog's): presence counts only what was asked. */
  planDays: PlanDayOptions;
  /** «إظهار التاريخ الهجري»: the Hijri month beside the Gregorian one. */
  showHijri: boolean;
  onSelect: (date: string) => void;
  onMonthChange: (month: YearMonth) => void;
  /** The section's action on its title line («ضبط الهجري» in «سجلّي»). */
  action?: ReactNode;
  /** The first weekday of each row: the member's review day, as the week strip and the week table (round 6 §2). */
  weekStart?: number;
}

/**
 * The one month calendar of «سجلّي»: days present in the last 30 and the plans' kind band, then the month with a
 * presence mark per day, the occasions and the heavy days marked. A tapped day opens its list under the grid.
 */
export function HubMonth({ store, today, selected, month, occasions, planDays, showHijri, onSelect, onMonthChange, action, weekStart }: HubMonthProps) {
  const t = useTranslations('practice.hub.month');
  const tGrid = useTranslations('practice.monthGrid');
  const tState = useTranslations('practice.dayState.states');
  const hijriOffset = store.settings.hijriOffset;
  const first = firstOfMonth(month);
  const last = lastOfMonth(month);

  const days = useMemo(() => {
    const end = last < today ? last : today;
    if (first > end) return new Map<string, DayPresence>();
    return new Map(presence(store, first, end, planDays).map((day) => [day.date, day]));
  }, [store, first, last, today, planDays]);

  const heavyDays = useMemo(() => new Set(heavyDaysIn(store, first, last < today ? last : today)), [store, first, last, today]);

  const marks = useMemo(
    () => occasionsByDate(occasions ? computeOccasionDates(occasions, first, last, hijriOffset) : []),
    [occasions, first, last, hijriOffset],
  );

  const summary = useMemo(() => monthSummary(store, today, MONTH_DAYS, planDays), [store, today, planDays]);
  const line = [
    t('presentDays', { count: summary.presentDays, n: formatDigits(summary.presentDays), total: formatDigits(MONTH_DAYS) }),
    summary.band ? t(`band.${summary.band}`) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section aria-labelledby="hub-month-title" className="flex flex-col gap-3">
      <TitleRow action={action}>
        <h2 id="hub-month-title" className="text-xl font-medium">
          {t('title')}
        </h2>
        <p className="text-sm leading-7 text-muted-foreground">{line}</p>
      </TitleRow>
      <MonthGrid
        month={month}
        today={today}
        selected={selected}
        hijriOffset={hijriOffset}
        showHijri={showHijri}
        occasions={marks}
        presence={days}
        heavyDays={heavyDays}
        onSelect={onSelect}
        onMonthChange={onMonthChange}
        weekStart={weekStart}
      />
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <PresenceMark level="full" />
          {tGrid('presenceFull')}
        </li>
        <li className="flex items-center gap-1.5">
          <PresenceMark level="partial" />
          {tGrid('presencePartial')}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-1.5 rounded-full bg-intent-good-deed" />
          {tGrid('occasion')}
        </li>
        {heavyDays.size > 0 ? (
          <li className="flex items-center gap-1.5">
            <CloudSun aria-hidden className="size-3" />
            {tState('busy')}
          </li>
        ) : null}
      </ul>
    </section>
  );
}
