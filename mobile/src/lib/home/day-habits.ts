/**
 * «عادات اليوم» on the home (owner round 10): the daily habits alone. «الفرائض» stay in «عاداتي › فرائضي» and the
 * periodic acts in their tab, so the home's count never includes a row it does not show.
 */

import { isBarredOnDay, isCustomPeriodic, isExcused, isPaused, planAsksOn, type LocalDate, type Plan, type PlanDayOptions, type Store } from '@thekra/practice-core';
import type { CatalogHabit } from '../practice/catalog-types';
import { habitFor } from '../practice/reminders';

export interface HomeDayHabits {
  /** A daily habit outside the archive exists. */
  hasHabits: boolean;
  /** The habits listed today, each one ready to tick. */
  shown: Plan[];
  /** How many of them the day asks for: none on an excused day (sick, travelling), whose rows can still be ticked. */
  asked: number;
  done: number;
}

export function homeDayHabits(store: Store, today: LocalDate, habits: readonly CatalogHabit[], planDays: PlanDayOptions): HomeDayHabits {
  const daily = store.plans.filter((p) => !isPaused(p) && !isCustomPeriodic(p) && habitFor(p, habits)?.kind !== 'periodic');
  const shown = daily.filter((p) => planAsksOn(p, today, planDays) && !isBarredOnDay(store, p, today));
  return {
    hasHabits: daily.length > 0,
    shown,
    asked: isExcused(store, today) ? 0 : shown.length,
    done: shown.filter((p) => (p.log[today] ?? 0) > 0).length,
  };
}
