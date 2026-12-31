/**
 * «عادات اليوم» on the home (owner round 10): the daily habits alone. «الفرائض» stay in «عاداتي › فرائضي» and the
 * periodic acts in their tab, so the home's count never includes a row it does not show.
 */

import { isBarredOnDay, isExcused, isPaused, isPeopleRight, planAsksOn, type LocalDate, type Plan, type PlanDayOptions, type Store } from '@thekra/practice-core';
import type { CatalogHabit } from '../practice/catalog-types';
import { isPeriodicPlan } from '../practice/reminders';

export interface HomeDayHabits {
  /** A daily habit outside the archive exists. */
  hasHabits: boolean;
  /** The habits listed today, each one ready to tick. */
  shown: Plan[];
  /**
   * How many of them the day asks for: none on an excused day (sick, travelling), whose rows can still be ticked. A habit
   * of people's rights is listed and never counted.
   */
  asked: number;
  done: number;
}

export function homeDayHabits(store: Store, today: LocalDate, habits: readonly CatalogHabit[], planDays: PlanDayOptions): HomeDayHabits {
  const daily = store.plans.filter((p) => !isPaused(p) && !isPeriodicPlan(p, habits));
  const shown = daily.filter((p) => planAsksOn(p, today, planDays) && !isBarredOnDay(store, p, today));
  const counted = shown.filter((p) => !isPeopleRight(p));
  return {
    hasHabits: daily.length > 0,
    shown,
    asked: isExcused(store, today) ? 0 : counted.length,
    done: counted.filter((p) => (p.log[today] ?? 0) > 0).length,
  };
}
