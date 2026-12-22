/**
 * «منهجية الزلّات» on «اليوم» (as on the website): a habit that relapsed asks to start a new count (the reason, and a
 * lighter amount or an easier near target); a milestone reached this week is said once in a quiet line; many «القدر
 * الأدنى» days in the window get a gentle word. All verdicts come from practice-core `runStatus`.
 */

import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react-native';
import {
  firstMilestone,
  isSlipsPlan,
  lastMilestone,
  methodConfig,
  milestoneNews,
  RELAPSE_REASONS,
  relapseChoices,
  restartRun,
  runStatus,
  updatePlan,
  type LocalDate,
  type Plan,
  type RelapseReason,
  type RunStatus,
} from '@thekra/practice-core';
import { planTitleOf } from '@/components/practice/hub/HeartCards';
import { usePracticeCatalog } from '@/lib/api/practice';
import type { CatalogHabit, UiLocale } from '@/lib/practice/catalog-types';
import { formatAmount, habitFor } from '@/lib/practice/reminders';
import { today as todayFn, usePracticeStore } from '@/lib/practice/practice-store';
import { usePlanDays } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles } from '@/theme';
import { BottomSheet, Button, ButtonPair, Card, Chip, Text, toast, Wrap } from '@/ui';

const makeStyles = () => ({
  list: { gap: space.sm },
  card: { gap: space.sm },
  group: { gap: space.sm },
  sheet: { gap: space.lg },
});

interface Notice {
  plan: Plan;
  status: RunStatus;
  milestone: number | null;
}

export function MethodNotices({ today }: { today: LocalDate }) {
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const habits = usePracticeCatalog(locale).data?.habits ?? [];
  const planDays = usePlanDays();
  const notices = useMemo(
    () =>
      store.plans.flatMap((plan): Notice[] => {
        const status = runStatus(store, plan, today, planDays);
        if (!status) return [];
        const milestone = milestoneNews(status, today);
        return status.relapse || milestone !== null || status.manyMinimumDays ? [{ plan, status, milestone }] : [];
      }),
    [store, today, planDays],
  );
  if (notices.length === 0) return null;
  return (
    <View style={styles.list}>
      {notices.map((notice) => (
        <NoticeCard key={notice.plan.id} notice={notice} habits={habits} locale={locale} />
      ))}
    </View>
  );
}

function NoticeCard({ notice, habits, locale }: { notice: Notice; habits: readonly CatalogHabit[]; locale: UiLocale }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [isOpen, setIsOpen] = useState(false);
  const { plan, status, milestone } = notice;
  const title = planTitleOf(plan, habits, locale);
  const config = methodConfig();
  const milestoneKey = milestone === lastMilestone(config) ? 'last' : milestone === firstMilestone(config) ? 'first' : 'middle';
  const line = status.relapse
    ? t(`habitsHub.method.relapse.${status.relapse.cause}`, { count: config.consecutiveSlips })
    : milestone !== null
      ? t(`habitsHub.method.milestone.${milestoneKey}`, { n: milestone })
      : t('habitsHub.method.manyMinimum', { n: status.window.minimumDays });
  return (
    <Card style={styles.card}>
      <Text variant="small" tone="muted">
        {title}
      </Text>
      <Text>{line}</Text>
      {status.relapse ? (
        <>
          <Button label={t('habitsHub.method.relapse.open')} icon={RotateCcw} variant="outline" size="sm" onPress={() => setIsOpen(true)} />
          {isOpen ? <RelapseSheet plan={plan} title={title} habit={habitFor(plan, habits)} locale={locale} onClose={() => setIsOpen(false)} /> : null}
        </>
      ) : null}
    </Card>
  );
}

const KEEP = -1;

interface IRelapseSheetProps {
  plan: Plan;
  title: string;
  habit: CatalogHabit | undefined;
  locale: UiLocale;
  onClose: () => void;
}

function RelapseSheet({ plan, title, habit, locale, onClose }: IRelapseSheetProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const setStore = usePracticeStore((s) => s.setStore);
  const [reason, setReason] = useState<RelapseReason | null>(null);
  const [lighter, setLighter] = useState(KEEP);
  const sin = isSlipsPlan(plan);
  // A sin that wrongs people keeps the target 0: no easier one is offered (round 9, م1).
  const slipCategory = habit?.slips?.category;
  const choices = useMemo(() => relapseChoices(plan, undefined, slipCategory), [plan, slipCategory]);
  const unitFallback = { minutes: t('practice.units.minutes'), count: t('practice.units.count'), times: t('practice.units.times') };
  const amountLabel = (n: number) => formatAmount(n, plan.unit, habit, locale, unitFallback);
  const label = (n: number) => (sin ? t('habitsHub.method.relapse.targetOption', { n }) : amountLabel(n));
  const keepLabel = sin ? t('habitsHub.method.relapse.keepTarget', { n: plan.method?.target ?? 0 }) : t('habitsHub.method.relapse.keepAmount', { amount: amountLabel(plan.amount) });

  function handleStart() {
    const chosen = lighter === KEEP ? undefined : lighter;
    setStore((s) =>
      updatePlan(s, plan.id, (p) =>
        restartRun(p, todayFn(), {
          cause: 'relapse',
          ...(reason ? { reason } : {}),
          ...(chosen === undefined ? {} : sin ? { target: chosen } : { amount: chosen }),
        }),
      ),
    );
    onClose();
    toast(t('habitsHub.method.relapse.started'));
  }

  return (
    <BottomSheet
      visible
      title={t('habitsHub.method.relapse.title', { title })}
      onClose={onClose}
      footer={<ButtonPair size="lg" primary={{ label: t('habitsHub.method.relapse.start'), onPress: handleStart }} secondary={{ label: t('habitsHub.method.relapse.later'), onPress: onClose }} />}
    >
      <View style={styles.sheet}>
        <Text tone="muted">{t('habitsHub.method.relapse.lead')}</Text>
        <View style={styles.group}>
          <Text variant="heading" accessibilityRole="header">
            {t('habitsHub.method.relapse.reason')}
          </Text>
          <Wrap>
            {RELAPSE_REASONS.map((r) => (
              <Chip key={r} label={t(`habitsHub.method.relapse.reasons.${r}`)} selected={reason === r} onPress={() => setReason(r)} />
            ))}
          </Wrap>
        </View>
        {choices.length > 0 ? (
          <View style={styles.group}>
            <Text variant="heading" accessibilityRole="header">
              {t(sin ? 'habitsHub.method.relapse.lighterTarget' : 'habitsHub.method.relapse.lighterAmount')}
            </Text>
            <Wrap>
              <Chip label={keepLabel} selected={lighter === KEEP} onPress={() => setLighter(KEEP)} />
              {choices.map((n) => (
                <Chip key={n} label={label(n)} selected={lighter === n} onPress={() => setLighter(n)} />
              ))}
            </Wrap>
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}
