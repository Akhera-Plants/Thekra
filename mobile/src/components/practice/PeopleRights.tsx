/**
 * A habit of not wronging people (practice-core `isPeopleRight`; owner 2026-12-22: these are never measured by a number).
 * A day has two answers, «سلمتُ منه» and «وقعتُ فيه», with no counter, and after a wrong comes what its owner is due:
 * an-Nawawi's condition word for word (catalog `peopleRightsCondition`) and «أدّيتُ ما استطعت من حقه».
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  clearSlips,
  logSlips,
  markRightGiven,
  peopleRightDay,
  unmarkMadeUp,
  updatePlan,
  type LocalDate,
  type Plan,
} from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { shortDayTitle } from '@/lib/practice/calendar-grid';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useDateNames } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { RulingQuote } from '@/components/practice/sin/PeopleRightsRuling';
import { space, useStyles } from '@/theme';
import { BottomSheet, Button, Chip, Text, toast, Wrap } from '@/ui';

const makeStyles = () => ({
  right: { gap: space.md },
});

interface IPeopleRightDayProps {
  plan: Plan;
  title: string;
  date: LocalDate;
  today: LocalDate;
}

/** The two answers of a day; the chosen one pressed again takes the entry back. */
export function PeopleRightChoice({ plan, title, date, today, onAnswer }: IPeopleRightDayProps & { onAnswer?: () => void }) {
  const { t } = useTranslation();
  const setStore = usePracticeStore((s) => s.setStore);
  const state = peopleRightDay(plan, date);
  const answer = (next: 'clear' | 'happened') => {
    setStore((s) => updatePlan(s, plan.id, (p) => (state === next ? clearSlips(p, date) : logSlips(p, date, next === 'happened' ? 1 : 0, today))));
    onAnswer?.();
  };
  return (
    <View accessibilityLabel={title}>
      <Wrap>
        <Chip label={t('habitsHub.peopleRights.clear')} selected={state === 'clear'} onPress={() => answer('clear')} />
        <Chip label={t('habitsHub.peopleRights.happened')} selected={state === 'happened'} onPress={() => answer('happened')} />
      </Wrap>
    </View>
  );
}

/** An-Nawawi's condition and the button under it. The heading is the caller's. */
export function RightToGive({ onGive }: { onGive: () => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const condition = usePracticeCatalog(useUiLocale()).data?.sinPrograms.common.peopleRightsCondition;
  return (
    <View style={styles.right}>
      {condition ? <RulingQuote ruling={condition} /> : null}
      <Button label={t('habitsHub.peopleRights.give')} onPress={onGive} />
    </View>
  );
}

/** Marks the right of `date` as given, answered with its line and «تراجع». */
export function useGiveRight(): (planId: string, date: LocalDate, today: LocalDate) => void {
  const { t } = useTranslation();
  const setStore = usePracticeStore((s) => s.setStore);
  return (planId, date, today) => {
    setStore((s) => updatePlan(s, planId, (p) => markRightGiven(p, date, { on: today, today })));
    toast({
      message: t('habitsHub.peopleRights.given'),
      actionLabel: t('practice.plan.undo'),
      onAction: () => setStore((s) => updatePlan(s, planId, (p) => unmarkMadeUp(p, date))),
    });
  };
}

/** «ما عليك لصاحب الحق» under a habit's row and on its page: a button that opens {@link RightToGive} for the day still owed. */
export function RightToGiveAction({ plan, title, date, today }: IPeopleRightDayProps) {
  const { t } = useTranslation();
  const names = useDateNames();
  const giveRight = useGiveRight();
  const [isOpen, setIsOpen] = useState(false);
  const label = t('habitsHub.peopleRights.owed');
  return (
    <>
      <Button label={label} variant="outline" size="sm" onPress={() => setIsOpen(true)} accessibilityLabel={`${label}: ${title}`} />
      {isOpen ? (
        <BottomSheet visible title={label} onClose={() => setIsOpen(false)}>
          <Text variant="small" tone="muted">{`${title} · ${shortDayTitle(date, names)}`}</Text>
          <RightToGive
            onGive={() => {
              setIsOpen(false);
              giveRight(plan.id, date, today);
            }}
          />
        </BottomSheet>
      ) : null}
    </>
  );
}
