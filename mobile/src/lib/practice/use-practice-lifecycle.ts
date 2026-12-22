/**
 * Keeps the practice feature alive in the background of the UI:
 * - hydrates the on-device store;
 * - re-plans local notifications after every change (debounced) and on every foreground;
 * - syncs plans/relatives/settings with the account when signed in (on sign-in, on foreground, 3 s after a
 *   local edit, every 15 minutes while the app is active — sync contract §5);
 * - keeps the encrypted sin vault in step while it is unlocked (vault-runner.ts);
 * - opens the right screen when a reminder is tapped.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { reviewDayOf, type PlanUnit } from '@thekra/practice-core';
import { useAuthStore } from '../stores/auth-store';
import { queryKeys } from '../query-keys';
import type { PracticeCatalog, UiLocale } from './catalog-types';
import { nowTime } from './format';
import { applyReminders, configureNotificationHandler, onReminderTapped } from './notifications';
import { usePracticeStore, today } from './practice-store';
import { planReminders, type ReminderTexts } from './reminders';
import { pendingCount, syncPractice, useSyncStatus } from './sync-runner';
import { toast } from '../../ui/Toast';
import { pushVault, refreshVault } from './vault-runner';
import { refreshPrayerTimes } from './prayer';
import { useHabitMethod } from './use-habit-method';

const SYNC_INTERVAL_MS = 15 * 60 * 1000;
import { readNotificationCopy, usePracticeCatalog } from '../api/practice';

type T = (key: string, opts?: Record<string, unknown>) => string;

export function reminderTexts(t: T, locale: UiLocale): ReminderTexts {
  const unitFallback: Partial<Record<PlanUnit, string>> = {
    minutes: t('practice.units.minutes'),
    count: t('practice.units.count'),
    times: t('practice.units.times'),
  };
  return {
    habitBody: (amount) => t('practice.notify.habitBody', { amount }),
    slipsBody: t('practice.notify.slipsBody'),
    kinshipTitle: t('practice.notify.kinshipTitle'),
    kinshipBodyGeneric: (count) => t('practice.notify.kinshipBodyGeneric', { count }),
    kinshipBodyNames: (names) => t('practice.notify.kinshipBodyNames', { names }),
    sinBody: t('practice.notify.sinBody'),
    sinHeartBody: t('practice.notify.sinHeartBody'),
    unitFallback,
    listSeparator: locale === 'ar' ? '، ' : ', ',
    wirdTitle: t('practice.notify.wirdTitle'),
    eveningBody: t('practice.notify.eveningBody'),
    fridayTitle: t('practice.notify.fridayTitle'),
    fridayBody: t('practice.notify.fridayBody'),
    digestBody: (count) => t('practice.notify.digestBody', { count }),
  };
}

export function useUiLocale(): UiLocale {
  const { i18n } = useTranslation();
  return i18n.language === 'en' ? 'en' : 'ar';
}

/** Re-plans and applies the reminders now (also used right after a permission prompt). */
export function useRescheduleReminders(): () => Promise<void> {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const qc = useQueryClient();
  return useCallback(async () => {
    // Fetched first (stale after 15 minutes; offline: the cached copy), so the store read below is the latest.
    const copy = await readNotificationCopy(qc);
    const { store, prefs, heart, hydrated } = usePracticeStore.getState();
    if (!hydrated) return;
    const catalog = qc.getQueryData<{ data: PracticeCatalog }>(queryKeys.practice.catalog(locale))?.data;
    const planned = planReminders({
      store,
      prefs,
      habits: catalog?.habits ?? [],
      today: today(),
      now: nowTime(),
      locale,
      texts: reminderTexts(t as unknown as T, locale),
      // The weekly review's day is the synced setting; no reminder once that day's review is saved, or while it is off.
      reviewDay: reviewDayOf(store),
      reviewDoneOn: (day) => !heart.prefs.fridayReview || heart.weekly.some((w) => w.weekOf === day),
      // «نية اليوم» (round 6): no reminder on a day whose intention is made.
      intentionDoneOn: (day) => heart.intentions.some((i) => i.date === day),
      // «مناسبة قريبة»: the catalog's occasions (public, the same for everyone).
      occasions: catalog?.occasions,
      // «مراجعة التنبيهات»: the approved words, and the kinds stopped for everyone.
      copy,
    });
    await applyReminders(planned, t('practice.notify.channelName'));
  }, [qc, locale, t]);
}

export function usePracticeLifecycle(): void {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const refusedNotice = useSyncStatus((s) => s.refusedNotice);
  const user = useAuthStore((s) => s.user);
  const hydrate = usePracticeStore((s) => s.hydrate);
  const hydrated = usePracticeStore((s) => s.hydrated);
  const catalog = usePracticeCatalog(locale);
  const reschedule = useRescheduleReminders();
  const rescheduleRef = useRef(reschedule);
  rescheduleRef.current = reschedule;
  const userIdRef = useRef<string | null>(null);
  userIdRef.current = user?.id ?? null;
  // The account whose first sync of this run is in (a guest needs none): «منهجية الزلّات» waits for it.
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  useHabitMethod(catalog.data?.habits, catalog.data?.sinPrograms.tracks, hydrated && (!user?.id || syncedFor === user.id));

  useEffect(() => {
    configureNotificationHandler();
    void hydrate();
    return onReminderTapped((route) => router.push(route as never));
  }, [hydrate]);

  // Store or prefs changed → re-plan reminders (debounced 0.8 s); pending sync items → sync (debounced 3 s);
  // programs changed (signed in) → seal and PUT the vault (debounced 1.5 s; pending while it is locked).
  useEffect(() => {
    if (!hydrated) return;
    let remindTimer: ReturnType<typeof setTimeout> | null = null;
    let syncTimer: ReturnType<typeof setTimeout> | null = null;
    let vaultTimer: ReturnType<typeof setTimeout> | null = null;
    const unsub = usePracticeStore.subscribe((state, prev) => {
      if (state.store === prev.store && state.prefs === prev.prefs && state.heart === prev.heart) return;
      if (remindTimer) clearTimeout(remindTimer);
      remindTimer = setTimeout(() => void rescheduleRef.current(), 800);
      const userId = userIdRef.current;
      // Only local edits leave something pending; applying a server response does not, so this cannot loop.
      if (userId && state.store !== prev.store && pendingCount() > 0) {
        if (syncTimer) clearTimeout(syncTimer);
        syncTimer = setTimeout(() => void syncPractice(userId), 3000);
      }
      // «تخفَّف» is always saved to the account: while the key is not in memory the change is marked pending.
      if (state.store.programs !== prev.store.programs && userId) {
        if (vaultTimer) clearTimeout(vaultTimer);
        vaultTimer = setTimeout(() => void pushVault(), 1500);
      }
    });
    void rescheduleRef.current();
    // Prayer anchors: fetch 30 days of times for the chosen city when they run low (the store change re-plans).
    void refreshPrayerTimes();
    return () => {
      unsub();
      if (remindTimer) clearTimeout(remindTimer);
      if (syncTimer) clearTimeout(syncTimer);
      if (vaultTimer) clearTimeout(vaultTimer);
    };
  }, [hydrated]);

  // The catalog (titles, unit words) arrived or the language changed → re-plan.
  useEffect(() => {
    if (hydrated && catalog.data) void rescheduleRef.current();
  }, [hydrated, catalog.data, locale]);

  // Signed in (or switched account) → sync, then open the vault if it can be. (Sign-out locks the vault in
  // auth-store `clearSession`.)
  useEffect(() => {
    if (hydrated && user?.id) {
      const id = user.id;
      void syncPractice(id).then((result) => {
        // The account's settings are in: the device's old review day may move now (practice-store `adoptReviewDay`).
        if (result === 'ok') {
          usePracticeStore.getState().adoptReviewDay();
          setSyncedFor(id);
        }
        return refreshVault(id);
      });
    }
  }, [hydrated, user?.id]);

  // The server kept refusing some of what this device sends: say so once (round 9 ش-12), not on every run.
  useEffect(() => {
    if (!refusedNotice) return;
    toast(t('settings.syncRefused'));
    useSyncStatus.setState({ refusedNotice: false });
  }, [refusedNotice, t]);

  // Foreground → refresh the 14-day window, sync, refresh the vault; every 15 minutes while active → sync.
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    const startInterval = () => {
      if (interval) clearInterval(interval);
      interval = setInterval(() => {
        if (userIdRef.current) void syncPractice(userIdRef.current);
      }, SYNC_INTERVAL_MS);
    };
    startInterval();
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') {
        if (interval) clearInterval(interval);
        interval = null;
        return;
      }
      startInterval();
      if (!usePracticeStore.getState().hydrated) return;
      void rescheduleRef.current();
      void refreshPrayerTimes();
      const id = userIdRef.current;
      if (id) void syncPractice(id).then(() => refreshVault(id));
    });
    return () => {
      sub.remove();
      if (interval) clearInterval(interval);
    };
  }, []);
}
