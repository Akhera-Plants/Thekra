/**
 * Today's habits inside the home's opened «سجّل يومك» (LayoutHome.tsx), each ticked and unticked right here with the box
 * and the inline «تراجع» of «عاداتي»: the row stays, checked. The bar above it carries the count, from the same rows
 * (`homeDayHabits`).
 */

import React, { useMemo } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';
import { isSlipsPlan, type LocalDate } from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { homeDayHabits, type HomeDayHabits } from '@/lib/home/day-habits';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useAgendaActions, useAgendaRows, useDayAgenda, usePlanDays } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { SlipsRow } from '@/components/practice/habits/TodayRows';
import { HabitRow } from '@/components/practice/hub/AgendaRows';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Icon, Text } from '@/ui';

const makeStyles = (t: Theme) => ({
  block: { gap: space.md },
  progress: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: t.colors.muted,
    overflow: 'hidden' as const,
    flexDirection: 'row' as const,
  },
  progressFill: { height: 8, borderRadius: radius.full, backgroundColor: t.colors.primary },
  complete: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
});

export function useHomeDayHabits(today: LocalDate): HomeDayHabits {
  const store = usePracticeStore((s) => s.store);
  const habits = usePracticeCatalog(useUiLocale()).data?.habits;
  const planDays = usePlanDays();
  return useMemo(() => homeDayHabits(store, today, habits ?? [], planDays), [store, today, habits, planDays]);
}

export function TodayHabits({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { shown, asked, done } = useHomeDayHabits(today);
  const rows = useAgendaRows(useDayAgenda(today), today, today);
  const actions = useAgendaActions(today);
  const last = actions.lastLog;
  const undoFor = (planId: string) =>
    last?.kind === 'habit' && last.planId === planId && last.date === today ? (last.cleared ? ('cleared' as const) : ('logged' as const)) : null;
  const share = asked > 0 ? done / asked : 0;
  return (
    <View style={styles.block}>
      {asked > 0 ? (
        <View style={styles.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: asked, now: done }}>
          <View style={[styles.progressFill, { flex: share }]} />
          <View style={{ flex: 1 - share }} />
        </View>
      ) : null}
      <View>
        {rows.map((row) => {
          const plan = row.kind === 'habit' ? shown.find((p) => p.id === row.item.planId) : undefined;
          if (row.kind !== 'habit' || !plan) return null;
          if (isSlipsPlan(plan)) return <SlipsRow key={row.key} plan={plan} title={row.title} today={today} />;
          return (
            <HabitRow
              key={row.key}
              item={row.item}
              title={row.title}
              meta={row.meta}
              canLog
              undo={undoFor(row.item.planId)}
              onToggle={actions.toggleHabit}
              onUndo={actions.undo}
              onMinimum={row.canMinimum ? actions.logMinimum : undefined}
            />
          );
        })}
      </View>
      {asked > 0 && done === asked ? (
        <View style={styles.complete}>
          <Icon icon={Check} size={18} tone="link" />
          <Text variant="body" tone="link">
            {t('practice.celebrate.dayDone')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
