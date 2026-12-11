/**
 * «عاداتي › عاداتي» of the trial layouts (`homeLayout` a and b; owner 2026-12-10). The habits grouped by part of the day
 * («الصباح · النهار · المساء», hub-view `dayPartOf`: each habit's first slot, prayer anchors resolved with the day's
 * prayer times; empty parts left out), each with the current app's row (`HabitRow`: progress, «⋯»), the «رسخت؟» offers,
 * «أضف عادة», then the archive. No «تخفّف» rows (they live in «توبتي») and no periodic acts (their own tab). Each habit
 * row carries its catalog icon (row-icons.ts). No «صحبة» line on a row: «صحبة» is not shown in the trial layouts for now.
 *
 * At the bottom, «أدوات تعينك» opens «استراتيجيات العادات» (the owner's choice, 2026-12-11); «رسائلي إلى نفسي» is the
 * «رسائلي» button by the page title, drawn by the habits screen on every tab.
 */

import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Lightbulb, Plus, Sprout } from 'lucide-react-native';
import { archivedPlans, graduationReady, habitListRows, LIMITS, prayerLookup, type LocalDate, type Plan } from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { byBand, dayPartOf } from '@/lib/practice/hub-view';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { habitFor } from '@/lib/practice/reminders';
import { HABIT_ICONS } from '@/lib/practice/row-icons';
import { useLimits } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { planTitleOf } from '@/components/practice/hub/HeartCards';
import { space, useStyles, type Theme } from '@/theme';
import { Button, EmptyState, ListRow, SectionDivider, SectionHeader, Text } from '@/ui';
import { ArchiveSheet, HabitAddChoiceSheet } from './HabitActions';
import { ArchiveSection, GraduationOffers, HabitRow } from './HabitsListTab';

const makeStyles = (_t: Theme) => ({
  root: { gap: space['2xl'] },
  section: { gap: space.xs },
  part: { gap: space.xs, paddingTop: space.sm },
});

const openStrategies = () => router.push('/practice/strategies');

export function LayoutHabitsBody({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const prayerCache = usePracticeStore((s) => s.prefs.prayerCache);
  const prayerCity = usePracticeStore((s) => s.prefs.prayer);
  const catalog = usePracticeCatalog(locale).data?.habits;
  const limits = useLimits(today);
  const [archiving, setArchiving] = useState<Plan | null>(null);
  const [limitOpen, setLimitOpen] = useState(false);
  const plans = useMemo(() => {
    const habits = catalog ?? [];
    const rows = habitListRows(store, null, { isPeriodicAct: (p) => habitFor(p, habits)?.kind === 'periodic' });
    return rows.flatMap((r) => (r.kind === 'habit' ? [r.plan] : []));
  }, [store, catalog]);
  const parts = useMemo(() => {
    const prayer = prayerLookup(prayerCache, prayerCity)(today);
    return byBand(plans, (plan) => dayPartOf(plan, prayer));
  }, [plans, prayerCache, prayerCity, today]);
  const ready = plans.filter((p) => graduationReady(p, today));
  const archived = archivedPlans(store);
  const title = (p: Plan) => planTitleOf(p, catalog ?? [], locale);

  function add() {
    if (!limits.canAdd('sapling')) setLimitOpen(true);
    else router.push('/practice/add');
  }

  return (
    <View style={styles.root}>
      <View style={styles.section}>
        <SectionHeader
          title={t('habitsHub.habits.title')}
          lead={t('habitsHub.habits.maxLine', { max: LIMITS.sapling, count: limits.sapling.count })}
          action={plans.length > 0 ? <Button label={t('habitsHub.habits.add')} icon={Plus} size="sm" onPress={add} /> : undefined}
        />
        <GraduationOffers plans={ready} today={today} title={title} />
        {plans.length === 0 ? (
          <EmptyState icon={Sprout} message={t('habitsHub.habits.empty')} actionLabel={t('habitsHub.habits.add')} onAction={add} />
        ) : (
          parts.map((part) => (
            <View key={part.band} style={styles.part}>
              <Text variant="small" weight="medium" tone="muted" accessibilityRole="header">
                {t(`homeLayout.dayParts.${part.band}`)}
              </Text>
              <View>
                {part.items.map((plan, i) => (
                  <HabitRow
                    key={plan.id}
                    plan={plan}
                    title={title(plan)}
                    today={today}
                    inCircle={false}
                    icon={plan.habitKey ? HABIT_ICONS[plan.habitKey] : undefined}
                    last={i === part.items.length - 1}
                    onArchive={() => setArchiving(plan)}
                  />
                ))}
              </View>
            </View>
          ))
        )}
      </View>

      {archived.length > 0 ? (
        <>
          <SectionDivider />
          <ArchiveSection plans={archived} today={today} title={title} />
        </>
      ) : null}

      <SectionDivider />
      <HelpTools />

      <ArchiveSheet plan={archiving ?? undefined} title={archiving ? title(archiving) : ''} today={today} visible={archiving !== null} onClose={() => setArchiving(null)} />
      <HabitAddChoiceSheet
        visible={limitOpen}
        today={today}
        onClose={() => setLimitOpen(false)}
        onFreed={() => {
          setLimitOpen(false);
          router.push('/practice/add');
        }}
      />
    </View>
  );
}

/** «أدوات تعينك»: the strategies as an ordinary row at the bottom. */
function HelpTools() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.section}>
      <SectionHeader title={t('homeLayout.tools')} />
      <ListRow icon={Lightbulb} title={t('habitsHub.strategies.open')} hint={t('habitsHub.strategies.hint')} last onPress={openStrategies} />
    </View>
  );
}
