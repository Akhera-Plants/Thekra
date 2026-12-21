import { useEffect } from 'react';
import { adoptMethodAll, isCustomPeriodic, setMethodConfig, type Plan } from '@thekra/practice-core';
import { usePracticeMethod } from '../api/practice';
import type { CatalogHabit } from './catalog-types';
import { habitFor } from './reminders';
import { today, usePracticeStore } from './practice-store';

/**
 * «منهجية الزلّات» for the whole app (from `usePracticeLifecycle`): the server's numbers go to practice-core as soon as
 * they arrive (the defaults hold until then, and on any error), and an existing daily habit takes the method once
 * `ready` (the account's first sync is in, so a habit made on another device is not taken twice with two dates).
 */
export function useHabitMethod(habits: readonly CatalogHabit[] | undefined, ready: boolean): void {
  const { data: config } = usePracticeMethod();
  useEffect(() => {
    if (config !== undefined) setMethodConfig(config);
  }, [config]);

  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  useEffect(() => {
    if (!ready || !habits) return;
    const opts = {
      isPeriodicAct: (plan: Plan) => isCustomPeriodic(plan) || habitFor(plan, habits)?.kind === 'periodic',
      defaultRuleOf: (plan: Plan) => habitFor(plan, habits)?.defaultRule,
    };
    const d = today();
    // Only a store with a habit still to take the method is written (a weekly habit never takes one).
    if (adoptMethodAll(store, d, opts) === store) return;
    setStore((latest) => adoptMethodAll(latest, d, opts));
  }, [ready, habits, store, setStore]);
}
