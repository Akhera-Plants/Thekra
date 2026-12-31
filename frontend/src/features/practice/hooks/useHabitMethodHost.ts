import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { adoptMethodAll, setMethodConfig, sinCountsSlips, sinTrackOf, todayFrom, type Plan, type SinProgram } from '@thekra/practice-core';
import { useSession } from '@/features/auth/hooks/useSession';
import { getPracticeMethod } from '@/lib/api/practice';
import { limitOptions } from '@/lib/practice/limits';
import { updateStore } from '@/lib/practice/local-store';
import { habitOf } from '@/lib/practice/plans';
import { getServerSyncStatus, getSyncStatus, subscribeSyncStatus } from '@/lib/practice/sync-controller';
import { queryKeys } from '@/lib/query-keys';
import { usePracticeCatalog } from './usePracticeCatalog';
import { usePracticeStore } from './usePracticeStore';

/** The owner may change the numbers at any time; a page left open picks them up within this window. */
const METHOD_STALE_MS = 10 * 60 * 1000;

/**
 * «منهجية الزلّات» on every page (from `PracticeSyncHost`): the server's numbers go to practice-core as soon as they
 * arrive (the defaults hold until then, and on any error), and an existing daily habit takes the method once, after the
 * account's first sync (so a habit made on another device is not taken twice with two dates).
 */
export function useHabitMethodHost(): void {
  const { data: config } = useQuery({
    queryKey: queryKeys.practice.method,
    queryFn: async ({ signal }) => (await getPracticeMethod({ signal })).data,
    staleTime: METHOD_STALE_MS,
  });
  useEffect(() => {
    if (config !== undefined) setMethodConfig(config);
  }, [config]);

  const { isAuthenticated, isLoading } = useSession();
  const phase = useSyncExternalStore(subscribeSyncStatus, getSyncStatus, getServerSyncStatus).phase;
  const current = !isLoading && (isAuthenticated ? phase === 'synced' : true);
  const { data: catalog } = usePracticeCatalog();
  const store = usePracticeStore()?.store;
  const opts = useMemo(() => {
    if (!catalog) return null;
    const habits = new Map(catalog.habits.map((habit) => [habit.key, habit]));
    return {
      ...limitOptions(habits),
      defaultRuleOf: (plan: Plan) => habitOf(plan, habits)?.defaultRule,
      // A repentance program or a duty to build keeps no count of slips (catalog review, owner 2026-12-22).
      countsSlips: (program: SinProgram) => sinCountsSlips(sinTrackOf(catalog.sinPrograms.tracks, program.sinSlug)),
    };
  }, [catalog]);
  useEffect(() => {
    if (!current || !opts || !store) return;
    const today = todayFrom(new Date());
    // Only a store with a habit still to take the method is written (a weekly habit never takes one).
    if (adoptMethodAll(store, today, opts) === store) return;
    updateStore((latest) => adoptMethodAll(latest, today, opts));
  }, [current, opts, store]);
}
