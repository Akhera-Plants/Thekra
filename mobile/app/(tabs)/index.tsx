/**
 * Home (owner 2026-12-10/11; docs/research/ui-alternatives/directions/t2.html): a slim bar under the app header with
 * where the day stands and «سجّل يومك» (its sheet logs the prayers and «ورد اليوم»), then «تذكرة مختارة», then «في لحظات
 * مثل هذه» (`LayoutHome`). The reading lists are on «الأبواب». A guest sees the same day: the app is local-first, the log
 * is kept on this device.
 *
 * A first launch shows the tour's invitation under the header (`TourInvite`), until it is answered.
 *
 * The device-local «شعبة الأسبوع» switch of round 3 still moves once into the synced home sections (src/lib/home/
 * home-edit.ts), which «عاداتي › الكل» and «شعب الإيمان» read.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setHomeSections } from '@thekra/practice-core';
import { weekBranchMigration } from '@/lib/home/home-edit';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useHubDays } from '@/lib/practice/use-habits-hub';
import { AppHeader } from '@/components/nav/AppHeader';
import { LayoutHome } from '@/components/home/LayoutHome';
import { TourInvite } from '@/components/tour/TourInvite';
import { Screen } from '@/ui';

export default function HomeScreen() {
  const hydrated = usePracticeStore((s) => s.hydrated);
  const stored = usePracticeStore((s) => s.store.settings.homeSections);
  const weekBranchPref = usePracticeStore((s) => s.prefs.weekBranch);
  const setStore = usePracticeStore((s) => s.setStore);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  const { today } = useHubDays();
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  // One-time: the old device switch «شعبة الأسبوع» becomes the synced section (then the switch is cleared).
  useEffect(() => {
    if (!hydrated) return;
    const moved = weekBranchMigration(stored, weekBranchPref);
    if (moved) setStore((s) => setHomeSections(s, moved));
    if (weekBranchPref) setPrefs((p) => ({ ...p, weekBranch: false }));
  }, [hydrated, stored, weekBranchPref, setStore, setPrefs]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    void qc.refetchQueries({ type: 'active' }).finally(() => setRefreshing(false));
  }, [qc]);

  return (
    <Screen refreshing={refreshing} onRefresh={handleRefresh}>
      <AppHeader />
      <TourInvite />
      <LayoutHome today={today} />
    </Screen>
  );
}
