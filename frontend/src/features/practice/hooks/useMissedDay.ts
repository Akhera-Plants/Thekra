import { useCallback } from 'react';
import type { Plan } from '@thekra/practice-core';
import { missedDayOf, type MissedDay } from '@/lib/practice/make-up';
import { currentPrayerTimes } from '@/lib/practice/screen-stores';
import type { WirdContext } from './useWirdContext';

/** What a plan's last missed day still has, now: `later` or another good deed (practice-core `dayToMakeUp`). */
export function useMissedDay({ snapshot, catalog, habits, planDays, today, time }: WirdContext): (plan: Plan) => MissedDay | null {
  const { store } = snapshot;
  const { data } = catalog;
  return useCallback(
    (plan) => missedDayOf(plan, { store, catalog: data, habits, planDays, today, time, prayerTimesOn: currentPrayerTimes }),
    [store, data, habits, planDays, today, time],
  );
}
