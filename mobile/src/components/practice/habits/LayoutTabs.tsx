/**
 * Two bodies of «عاداتي» in the trial layouts (`homeLayout` a and b; docs/research/ui-alternatives/directions/t1.html
 * and t2.html). «عاداتي» is `LayoutHabitsBody`, «الأعمال الدورية» is `PeriodicTab` and «السجل» is `RecordTab`, as is.
 * Each one reuses the current app's parts:
 * - «فرائضي»: «الفرائض» with «قضاء الفوائت» (`FardGroup` of «اليوم»), «فرائض دورية» (صلاة الجمعة and زكاة الفطر:
 *   the member's own periodic acts, periodic-suggestions.ts, drawn as the periodic tab draws an act), then «أوقات الصلاة»;
 * - «توبتي»: the «تخفّف» rows exactly as «العادات» draws them (covered, a tap asks the device lock first,
 *   `useProgramReveal`) with a quiet «ابدأ برنامجًا آخر», or the start button. Both open the sins list (`/sins`), the
 *   same list «الأبواب › تخفَّف من ذنب» opens (owner 2026-12-10). No sin name shows here before the unlock.
 */

import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Clock, HandCoins, Landmark, type LucideIcon } from 'lucide-react-native';
import { habitListRows, periodicActs, type LocalDate } from '@thekra/practice-core';
import { cityLabel } from '@/lib/practice/city-name';
import { FARD_SUGGESTIONS, liveFardPlans, sameFardPlans, type FardPeriodicKey } from '@/lib/practice/periodic-suggestions';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { usePlanDays } from '@/lib/practice/use-habits-hub';
import { useProgramReveal } from '@/lib/practice/use-program-reveal';
import { space, useStyles, type Theme } from '@/theme';
import { Button, ListRow, SectionHeader, Text, TextLink } from '@/ui';
import { LightenRow } from './HabitsListTab';
import { PlanActRow } from './PeriodicTab';
import { SuggestionRow } from './PeriodicSuggestions';
import { FardGroup } from './TodayTab';

const makeStyles = (_t: Theme) => ({
  root: { gap: space['2xl'] },
  section: { gap: space.md },
  fardPeriodic: { gap: space.xs },
});

const FARD_ICONS: Readonly<Record<FardPeriodicKey, LucideIcon>> = { jumua: Landmark, fitr: HandCoins };

export function PrayersTab({ today }: { today: LocalDate }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles(makeStyles);
  const city = usePracticeStore((s) => s.prefs.prayer?.city ?? null);
  const cityValue = city ? cityLabel(city, i18n.language === 'en' ? 'en' : 'ar') : t('prayerTimes.notSet');
  return (
    <View style={styles.root}>
      <FardGroup today={today} />
      <FardPeriodicSection today={today} />
      <ListRow icon={Clock} title={t('more.items.prayer-times')} value={cityValue} chevron last onPress={() => router.push('/practice/prayer-times')} />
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
      <SectionHeader size="heading" title={t('homeLayout.fard.title')} />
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
            <SuggestionRow key={s.key} icon={FARD_ICONS[s.key]} suggestion={s.key} topic={s.topic} last={last} />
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
        <Button label={t('sinProgram.start')} onPress={openSins} arrow />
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
