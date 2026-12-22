/**
 * «سجلّي › بستان العادات» (owner 2026-12-19; round 10: the garden's one place): a line of hope over the garden (a prayer,
 * not a promise of reward, and quoted from no text), then the month between its arrows (no next month after the current
 * one), its beds (`RecordGarden`), the hadith of the planting of Paradise with its source and grade (it is about dhikr:
 * nothing here says a flower is a tree there), and what the days add up to (`RecordNumbers`). Before the first habit or
 * program there is no month to walk through: one line and «أضف عادة».
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react-native';
import { activePrograms, type LocalDate } from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { addMonths, monthEnd, monthStart, monthTitle } from '@/lib/practice/calendar-grid';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { isPeriodicPlan } from '@/lib/practice/reminders';
import { useDateNames } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { StoryBody } from '@/components/practice/hub/KnowledgeCards';
import { space, useStyles } from '@/theme';
import { Button, IconButton, Text } from '@/ui';
import { RecordGarden } from './RecordGarden';
import { RecordNumbers } from './RecordNumbers';

const makeStyles = () => ({
  root: { gap: space.xl },
  nav: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  navSpacer: { width: 48, height: 48 },
  grow: { flex: 1, minWidth: 0 },
  empty: { gap: space.md, alignItems: 'flex-start' as const },
});

const addHabit = () => router.push('/practice/add');

export function GardenTab({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const habits = usePracticeCatalog(useUiLocale()).data?.habits;
  const hasHabits = usePracticeStore(({ store }) => store.plans.some((p) => !isPeriodicPlan(p, habits ?? [])));
  const hasPrograms = usePracticeStore(({ store }) => activePrograms(store.programs).length > 0);
  return (
    <View style={styles.root}>
      {hasHabits || hasPrograms ? (
        <GardenMonth today={today} />
      ) : (
        <View style={styles.empty}>
          <Text variant="body" tone="muted">
            {t('habitsHub.record.garden.empty')}
          </Text>
          <Button label={t('practice.addHabit')} icon={Plus} variant="outline" onPress={addHabit} />
        </View>
      )}
      <RecordNumbers today={today} hasHabits={hasHabits} />
    </View>
  );
}

function GardenMonth({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const names = useDateNames();
  const current = monthStart(today);
  const [month, setMonth] = useState(current);
  const isCurrent = month >= current;
  return (
    <>
      <Text variant="body" tone="link">
        {t('habitsHub.record.garden.hope')}
      </Text>
      <View style={styles.nav}>
        <IconButton icon={locale === 'ar' ? ChevronRight : ChevronLeft} label={t('practice.hub.previousMonth')} onPress={() => setMonth((m) => addMonths(m, -1))} />
        <View style={styles.grow}>
          <Text variant="heading" align="center">
            {monthTitle(month, names)}
          </Text>
          <Text variant="small" tone="muted" align="center">
            {t('habitsHub.record.garden.monthLead')}
          </Text>
        </View>
        {isCurrent ? (
          <View style={styles.navSpacer} />
        ) : (
          <IconButton icon={locale === 'ar' ? ChevronLeft : ChevronRight} label={t('practice.hub.nextMonth')} onPress={() => setMonth((m) => addMonths(m, 1))} />
        )}
      </View>
      {/* Keyed by month: a flower picked in one month must not stay open, with its date, in another. */}
      <RecordGarden key={month} from={month} to={monthEnd(month)} today={today} current={isCurrent} empty={t('habitsHub.record.garden.monthEmpty')} />
      <StoryBody moment="garden" title={t('practice.story.garden')} />
    </>
  );
}
