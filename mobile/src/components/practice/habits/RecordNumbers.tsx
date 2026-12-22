/**
 * What the days of «سجلّي» add up to, under the garden (owner round 10; it was the tab «حصيلة»): the streak, one row per
 * habit (the share of its asked days over the last 30 and how far it is from taking root, as on the website), Ramadan's
 * step, then «الفرائض» when tracked. «قضاء الفوائت» is counted in «فرائضي», the programs in «توباتي» and «حصيلتي» in
 * «الكل», so none of them is repeated here. A number that has nothing to say yet is left out.
 */

import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { methodConfig, FARD_LABELS, fardEnabled, fardStats, habitCompletion, type LocalDate, type Plan } from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { commitmentRates } from '@/lib/practice/commitment';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { isPeriodicPlan } from '@/lib/practice/reminders';
import { usePlanDays, useStreak } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { RamadanBlock } from '@/components/practice/RamadanBlock';
import { planTitleOf } from '@/components/practice/hub/HeartCards';
import { StreakFlame } from '@/components/practice/hub/StreakFlame';
import { radius, space, useStyles, type Theme } from '@/theme';
import { ForwardChevron, HelpTip, Section, SectionDivider, SectionHeader, Text } from '@/ui';

const BAR = 6;

const makeStyles = (t: Theme) => ({
  section: { gap: space.sm },
  streak: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  num: { fontVariant: ['tabular-nums' as const] },
  shrink: { flexShrink: 1, minWidth: 0 },
  /** «أطول: n» at the row's end, after the «؟». */
  end: { marginStart: 'auto' as const },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.md,
    minHeight: 56,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  rowPressed: { backgroundColor: t.colors.muted },
  rowBody: { flex: 1, minWidth: 0, gap: 6 },
  track: { height: BAR, borderRadius: radius.full, backgroundColor: t.colors.muted, overflow: 'hidden' as const },
  fill: { height: BAR, borderRadius: radius.full, backgroundColor: t.colors.primary },
});

export function RecordNumbers({ today, hasHabits }: { today: LocalDate; hasHabits: boolean }) {
  const tracksPrayers = usePracticeStore((s) => fardEnabled(s.store));
  return (
    <>
      {hasHabits ? (
        <>
          <StreakRow today={today} />
          <CommitmentList today={today} />
          <RamadanBlock />
        </>
      ) : null}
      {tracksPrayers ? <FardStats today={today} divided={hasHabits} /> : null}
    </>
  );
}

function StreakRow({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { current, longest, display } = useStreak(today);
  // No streak yet and none before it: no «0 المداومة الحالية» (as on the website).
  if (display.kind === 'none') return null;
  if (display.kind === 'fresh') {
    return (
      <View style={styles.streak}>
        <StreakFlame size={24} />
        <Text variant="body" style={styles.shrink}>
          {t('practice.wird.streakFresh', { longest: t('record.longest', { count: display.longest }) })}
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.streak}>
      <View style={[styles.streak, styles.shrink]} accessible accessibilityLabel={`${t('practice.wird.streakLabel', { count: current })}. ${t('record.longest', { count: longest })}`}>
        <StreakFlame size={24} />
        <Text variant="title" style={styles.num}>
          {String(current)}
        </Text>
        <Text variant="body" style={styles.shrink} numberOfLines={1}>
          {t('record.current')}
        </Text>
      </View>
      {/* How the streak counts (practice-core `streak.ts`): excused days, heavy days, days still open to log. */}
      <HelpTip label={t('record.currentHelpLabel')} title={t('record.current')}>
        {t('record.currentHelp')}
      </HelpTip>
      <Text variant="small" tone="muted" style={styles.end} accessibilityElementsHidden importantForAccessibility="no">
        {t('record.longestShort', { count: longest })}
      </Text>
    </View>
  );
}

/** «التزامك بكل عادة»: practice-core `commitmentRates` over the last 30 full days, a heavy day counted as done. */
function CommitmentList({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const habits = usePracticeCatalog(locale).data?.habits;
  const planDays = usePlanDays();
  const rates = useMemo(
    () => commitmentRates(store, today, { ...planDays, isPeriodicAct: (plan) => isPeriodicPlan(plan, habits ?? []) }),
    [store, today, habits, planDays],
  );
  return (
    <Section title={t('record.commitment.title')} lead={t('record.commitment.lead', { days: methodConfig().commitmentDays })}>
      {rates.length === 0 ? (
        <Text variant="small" tone="muted">
          {t('record.commitment.empty')}
        </Text>
      ) : (
        <View>
          {rates.map((rate) => {
            const plan = store.plans.find((p) => p.id === rate.planId);
            return plan ? <CommitmentRow key={plan.id} plan={plan} title={planTitleOf(plan, habits ?? [], locale)} percent={rate.percent} today={today} /> : null;
          })}
        </View>
      )}
    </Section>
  );
}

function CommitmentRow({ plan, title, percent, today }: { plan: Plan; title: string; percent: number; today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const rooted = habitCompletion(plan, today).percent;
  const rootedLine = rooted > 0 ? t('record.commitment.rooted', { percent: rooted }) : null;
  return (
    <Pressable
      onPress={() => router.push(`/practice/plan/${plan.id}`)}
      accessibilityRole="button"
      accessibilityLabel={[title, `${percent}%`, rootedLine].filter(Boolean).join('. ')}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowBody}>
        <Text variant="body" weight="medium" numberOfLines={2}>
          {title}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${percent}%` }]} />
        </View>
        {rootedLine ? (
          <Text variant="caption" tone="muted">
            {rootedLine}
          </Text>
        ) : null}
      </View>
      <Text variant="body" style={styles.num}>
        {`${percent}%`}
      </Text>
      <ForwardChevron size={16} tone="muted" />
    </Pressable>
  );
}

function FardStats({ today, divided }: { today: LocalDate; divided: boolean }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const { days, early, onTime, qada, allOnTimeDays } = fardStats(store, today);
  const within = early + onTime;
  if (within + qada === 0) return null;
  return (
    <>
      {divided ? <SectionDivider /> : null}
      <View style={styles.section}>
        <SectionHeader title={FARD_LABELS[locale].title} lead={t('habitsTab.record.fardLead', { days })} />
        {/* «في وقتها» counts every prayer made within its time; «أول وقتها» is the part of it at its start. */}
        {within > 0 ? <Text variant="body">{t('habitsTab.record.fardOnTime', { count: within })}</Text> : null}
        {early > 0 ? (
          <Text variant="body" tone="link">
            {t('habitsTab.record.fardEarly', { count: early })}
          </Text>
        ) : null}
        {qada > 0 ? <Text variant="body">{t('habitsTab.record.fardQada', { count: qada })}</Text> : null}
        {allOnTimeDays > 0 ? <Text variant="body">{t('habitsTab.record.fardFullDays', { count: allOnTimeDays })}</Text> : null}
      </View>
    </>
  );
}
