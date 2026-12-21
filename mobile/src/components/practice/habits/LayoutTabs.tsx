/**
 * Two tabs of «عاداتي» (docs/research/ui-alternatives/directions/t2.html); «الكل» is `TodayTab`, «عاداتي» is
 * `HabitsListTab`, «الأعمال الدورية» is `PeriodicTab` and «السجل» is `RecordTab`. Each one reuses their parts:
 * - «فرائضي» (owner round 8, R6/R8: four sections of one shape, each title with its one action opposite it, ordered
 *   by weight and use): «الفرائض» (`FardGroup` of «الكل»), «فرائض دورية» (صلاة الجمعة: the member's own periodic act,
 *   periodic-suggestions.ts, drawn as the periodic tab draws an act), then «قضاء الصلوات» and «قضاء الصيام»
 *   (QadaSections.tsx). «أوقات الصلاة» is not shown for now (owner 2026-12-11; its screen stays);
 * - «توبتي»: the «تخفّف» rows (`LightenRow`) (covered, a tap asks the device lock first,
 *   `useProgramReveal`) with a quiet «ابدأ برنامجًا آخر», or the start button (a fresh-start mark before its label).
 *   Both open the sins list (`/sins`), the same list «الأبواب › تخفَّف من ذنب» opens (owner 2026-12-10). No sin name
 *   shows here before the unlock.
 */

import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react-native';
import { habitListRows, periodicActs, type LocalDate } from '@thekra/practice-core';
import { openSignIn, usePracticeAccess } from '@/lib/auth/require-sign-in';
import { FARD_SUGGESTIONS, liveFardPlans, sameFardPlans } from '@/lib/practice/periodic-suggestions';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { FARD_PERIODIC_ICONS } from '@/lib/practice/row-icons';
import { usePlanDays } from '@/lib/practice/use-habits-hub';
import { useAuthStore } from '@/lib/stores/auth-store';
import { useProgramReveal } from '@/lib/practice/use-program-reveal';
import { space, useStyles, type Theme } from '@/theme';
import { Button, SectionHeader, Text, TextLink } from '@/ui';
import { LightenRow } from './HabitsListTab';
import { PlanActRow } from './PeriodicTab';
import { SuggestionRow } from './PeriodicSuggestions';
import { FastingQadaSection, PrayerQadaSection } from './QadaSections';
import { FardGroup } from './TodayTab';

const makeStyles = (_t: Theme) => ({
  root: { gap: space['2xl'] },
  section: { gap: space.md },
  fardPeriodic: { gap: space.xs },
  guestLine: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
  guestText: { flex: 1 },
});

const signInFromPrayers = () => openSignIn('/habits', 'sync');

export function PrayersTab({ today }: { today: LocalDate }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.root}>
      <GuestLine />
      <FardGroup today={today} showQada={false} />
      <FardPeriodicSection today={today} />
      <PrayerQadaSection />
      <FastingQadaSection />
    </View>
  );
}

/** For a guest only (owner round 8, R7): what this tab holds is on this device, and signing in syncs it. */
function GuestLine() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const isSignedOut = useAuthStore((s) => s.user === null && !s.isLoading);
  const isGuest = usePracticeAccess() === 'open' && isSignedOut;
  if (!isGuest) return null;
  return (
    <View style={styles.guestLine}>
      <Text variant="small" tone="muted" style={styles.guestText}>
        {t('homeLayout.fard.guestLine')}
      </Text>
      <TextLink label={t('auth.signInNow')} onPress={signInFromPrayers} />
    </View>
  );
}

/**
 * «فرائض دورية»: each فريضة added (its row as in «الأعمال الدورية») or offered, then where «وضع رمضان» shows. Ids of
 * plans deleted (here, from its edit, or on another device) leave the device list.
 */
function FardPeriodicSection({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const stored = usePracticeStore((s) => s.prefs.fardPeriodicPlans);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  const planDays = usePlanDays();
  const live = useMemo(() => liveFardPlans(stored, store.plans), [stored, store.plans]);
  const next = useMemo(() => periodicActs(store, today, planDays), [store, today, planDays]);

  useEffect(() => {
    if (!sameFardPlans(live, stored)) setPrefs((p) => ({ ...p, fardPeriodicPlans: live }));
  }, [live, stored, setPrefs]);

  return (
    <View style={styles.fardPeriodic}>
      <SectionHeader title={t('homeLayout.fard.title')} />
      <View>
        {FARD_SUGGESTIONS.map((s, i) => {
          const plan = store.plans.find((p) => p.id === live[s.key]);
          const last = i === FARD_SUGGESTIONS.length - 1;
          return plan ? (
            <PlanActRow
              key={s.key}
              act={{ key: `custom:${plan.id}`, plans: [plan], relatives: [] }}
              plan={plan}
              next={next.find((a) => a.id === plan.id)?.next ?? null}
              today={today}
              last={last}
            />
          ) : (
            <SuggestionRow key={s.key} icon={FARD_PERIODIC_ICONS[s.key]} suggestion={s.key} topic={s.topic} last={last} />
          );
        })}
      </View>
      <Text variant="small" tone="muted">
        {t('homeLayout.fard.ramadan')}
      </Text>
    </View>
  );
}

const openSins = () => router.push('/sins');

export function TawbaTab() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const reveal = useProgramReveal();
  const rows = useMemo(
    () =>
      habitListRows(store, store.programs.length > 0 ? store.programs : null, {
        hasPrograms: reveal.hasPrograms,
        ...(reveal.noCode ? { covered: false } : {}),
      }).filter((r) => r.kind === 'lighten'),
    [store, reveal.hasPrograms, reveal.noCode],
  );

  if (rows.length === 0) {
    return (
      <View style={styles.section}>
        <SectionHeader title={t('homeLayout.habitsTabs.tawba')} lead={t('homeLayout.tawba.lead')} />
        <Button label={t('sinProgram.start')} icon={Sparkles} onPress={openSins} />
      </View>
    );
  }
  return (
    <View style={styles.section}>
      <SectionHeader title={t('homeLayout.habitsTabs.tawba')} action={<TextLink label={t('homeLayout.tawba.more')} onPress={openSins} />} />
      <View>
        {rows.map((r, i) =>
          r.kind === 'lighten' ? (
            <LightenRow
              key={r.program?.sinSlug ?? `locked-${i}`}
              covered={r.covered}
              program={r.program}
              last={i === rows.length - 1}
              onOpen={() => void reveal.openProgram()}
            />
          ) : null,
        )}
      </View>
      {rows.some((r) => r.kind === 'lighten' && r.covered) ? (
        <Text variant="small" tone="muted">
          {t('homeLayout.tawba.covered')}
        </Text>
      ) : null}
    </View>
  );
}
