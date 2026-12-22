/**
 * A habit row of «اليوم» (owner round 6, C-02a; the reference's row, our kit): the round check (logs what is left),
 * the title and one short line, opening the habit page; for a counted habit asked for more than one unit the
 * reference's inline counter «2 / 4» with «+» (one unit a tap, hub-view `hasCounter`). Under the row, only when they
 * apply: «عوّضها» or «صلّحها» (a missed day: MakeUp.tsx, practice-core `makeUpOffer`) and «القدر الأدنى» (after a
 * missed day), or «سُجِّل · تراجع» after the last quick log.
 */

import React, { memo, useCallback } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { HeartHandshake, Minus, Plus } from 'lucide-react-native';
import {
  clearSlips,
  isPeopleRight,
  logSlips,
  madeUpOn,
  peopleRightDay,
  rightToGive,
  slipsCountKey,
  unmarkMadeUp,
  updatePlan,
  type HabitItem,
  type LocalDate,
  type Plan,
  type PlanUnit,
  type RakahCount,
} from '@thekra/practice-core';
import { hasCounter } from '@/lib/practice/hub-view';
import { today as todayFn, usePracticeStore } from '@/lib/practice/practice-store';
import { space, useStyles, type Theme } from '@/theme';
import { Button, IconButton, Text } from '@/ui';
import { CheckControl, IconLead, RowBody, UndoLine, type UndoKind } from '@/components/practice/hub/AgendaRows';
import { MadeUpLine } from '@/components/practice/MakeUp';
import { PeopleRightChoice, RightToGiveAction } from '@/components/practice/PeopleRights';

const makeStyles = (t: Theme) => ({
  row: { paddingVertical: space.xs, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  last: { borderBottomWidth: 0 },
  line: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xs, minHeight: 56 },
  settled: { opacity: 0.55 },
  body: { flex: 1, minWidth: 0 },
  counter: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 2 },
  count: { fontVariant: ['tabular-nums' as const], minWidth: 36, textAlign: 'center' as const },
  after: { paddingStart: 52, paddingBottom: space.sm },
  answers: { gap: space.sm, paddingStart: 52, paddingBottom: space.sm },
  answersAlone: { gap: space.sm },
  under: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: space.sm, paddingStart: 52 },
});

export interface TodayHabitRowProps {
  item: HabitItem;
  unit: PlanUnit;
  /** The habit's rak'ah counting, when it is a prayer (then there is no counter: its line counts rak'ahs). */
  rakah?: RakahCount;
  title: string;
  meta: string;
  canLog: boolean;
  undo: UndoKind | null;
  last?: boolean;
  onToggle: (item: HabitItem) => void;
  onAddOne: (item: HabitItem) => void;
  onUndo: () => void;
  onMinimum?: (item: HabitItem) => void;
  onFix?: (item: HabitItem) => void;
  /** «عوّضها» / «اختر عملًا صالحًا بدلها» for the last missed day (MakeUp.tsx). */
  makeUp?: React.ReactNode;
  /** Shown under «سُجِّل · تراجع» right after a tick («ترحيب حين تعود» or «نصّ في فضل العمل»). */
  afterLog?: React.ReactNode;
}

export const TodayHabitRow = memo(function TodayHabitRow({
  item,
  unit,
  rakah,
  title,
  meta,
  canLog,
  undo,
  last,
  onToggle,
  onAddOne,
  onUndo,
  onMinimum,
  onFix,
  makeUp,
  afterLog,
}: TodayHabitRowProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const counter = hasCounter(unit, item.required, item.complete, rakah);
  const open = useCallback(() => router.push(`/practice/plan/${item.planId}`), [item.planId]);
  return (
    <View style={[styles.row, last && styles.last]}>
      <View style={[styles.line, item.complete && styles.settled]}>
        <CheckControl label={title} checked={item.complete} partial={item.done > 0} disabled={!canLog} onPress={() => onToggle(item)} />
        <View style={styles.body}>
          <RowBody title={title} meta={meta} settled={item.complete} onPress={open} />
        </View>
        {counter ? (
          <View style={styles.counter}>
            <Text variant="small" tone="muted" style={styles.count} accessibilityLabel={t('habitsHub.today.counterLabel', { done: item.done, required: item.required })}>
              {`${item.done} / ${item.required}`}
            </Text>
            <IconButton icon={Plus} label={t('habitsHub.today.addOne', { habit: title })} onPress={() => onAddOne(item)} disabled={!canLog} />
          </View>
        ) : null}
      </View>
      {undo ? (
        <>
          <UndoLine kind={undo} onUndo={onUndo} />
          {undo === 'logged' && afterLog ? <View style={styles.after}>{afterLog}</View> : null}
        </>
      ) : onMinimum || onFix || makeUp ? (
        <View style={styles.under}>
          {makeUp}
          {onFix ? <Button label={t('myHabits.fix')} onPress={() => onFix(item)} variant="outline" size="sm" accessibilityLabel={`${t('myHabits.fix')}: ${title}`} /> : null}
          {onMinimum ? <Button label={t('habitsHub.today.minimum')} onPress={() => onMinimum(item)} variant="outline" size="sm" /> : null}
        </View>
      ) : null}
    </View>
  );
});

interface ISlipCounterProps {
  /** The day's count, or undefined while the day is not entered. */
  slips: number | undefined;
  title: string;
  disabled?: boolean;
  onCount: (slips: number) => void;
}

/** A day's count of slips («منهجية الزلّات»): «+» adds one as it happens, «−» takes one back (once there is one). */
export function SlipCounter({ slips, title, disabled, onCount }: ISlipCounterProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.counter}>
      {slips ? (
        <>
          <IconButton icon={Minus} label={t('habitsHub.today.slips.remove')} onPress={() => onCount(slips - 1)} disabled={disabled} />
          <Text variant="small" weight="medium" style={styles.count}>
            {String(slips)}
          </Text>
        </>
      ) : null}
      <IconButton icon={Plus} label={t('habitsHub.today.slips.add', { habit: title })} onPress={() => onCount((slips ?? 0) + 1)} disabled={disabled} />
    </View>
  );
}

interface ISlipsTodayRowProps {
  planId: string;
  title: string;
  /** The row's day count (`Plan.slips[date]`), or undefined while not entered. */
  slips: number | undefined;
  /** The near target of the habit. */
  target: number;
  canLog: boolean;
  last?: boolean;
  /** Opens the habit's page on a tap (not on that page itself). */
  linked?: boolean;
  /** «عُد بعمل صالح» after a slip (MakeUp.tsx). */
  makeUp?: React.ReactNode;
  /** «لم أزلّ اليوم» (0), or the count taken back when the day is entered. */
  onToggle: () => void;
  onCount: (slips: number) => void;
}

/**
 * «منهجية الزلّات»: a habit of leaving a sin, entered by its count. The circle says «لم أزلّ» (0); «+» adds a slip as it
 * happens, so the evening only confirms. Over the near target the day is a slip day, said nowhere here: no blame on the row.
 */
function SlipsTodayRow({ planId, title, slips, target, canLog, last, linked = true, makeUp, onToggle, onCount }: ISlipsTodayRowProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const open = useCallback(() => router.push(`/practice/plan/${planId}`), [planId]);
  const meta =
    slips === undefined
      ? target === 0
        ? t('habitsHub.today.slips.targetZero')
        : t('habitsHub.today.slips.target', { n: target })
      : slips === 0
        ? t('habitsHub.today.slips.none')
        : t(`habitsHub.today.slips.${slipsCountKey(slips, target)}`, { n: slips, target });
  const settled = slips === 0;
  return (
    <View style={[styles.row, last && styles.last]}>
      <View style={[styles.line, settled && styles.settled]}>
        <CheckControl label={t(slips ? 'habitsHub.today.slips.entered' : 'habitsHub.today.slips.noSlip', { habit: title })} checked={slips !== undefined} disabled={!canLog} onPress={onToggle} />
        <View style={styles.body}>
          {linked ? (
            <RowBody title={title} meta={meta} settled={settled} onPress={open} />
          ) : (
            <Text variant="small" tone="muted">
              {meta}
            </Text>
          )}
        </View>
        <SlipCounter slips={slips} title={title} disabled={!canLog} onCount={onCount} />
      </View>
      {makeUp ? <View style={styles.under}>{makeUp}</View> : null}
    </View>
  );
}

export interface ISlipsRowProps {
  plan: Plan;
  title: string;
  today: LocalDate;
  last?: boolean;
  /** Opens the habit's page on a tap (not on that page itself). */
  linked?: boolean;
  /** «عُد بعمل صالح» after a slip (MakeUp.tsx); people's rights have their own way back. */
  makeUp?: React.ReactNode;
}

/** Today's row of a habit of leaving a sin, written at once: its count, or for people's rights one of two answers. */
export function SlipsRow({ plan, title, today, last, linked, makeUp }: ISlipsRowProps) {
  const setStore = usePracticeStore((s) => s.setStore);
  if (isPeopleRight(plan)) return <PeopleRightTodayRow plan={plan} title={title} today={today} last={last} linked={linked} />;
  const update = (fn: (p: Plan) => Plan) => setStore((s) => updatePlan(s, plan.id, fn));
  return (
    <SlipsTodayRow
      planId={plan.id}
      title={title}
      slips={plan.slips?.[today]}
      target={plan.method?.target ?? 0}
      canLog
      last={last}
      linked={linked}
      makeUp={makeUp}
      onToggle={() => update((p) => (p.slips?.[today] !== undefined ? clearSlips(p, today) : logSlips(p, today, 0, todayFn())))}
      onCount={(n) => update((p) => logSlips(p, today, n, todayFn()))}
    />
  );
}

/** «سلمتُ منه» or «وقعتُ فيه»; then the right of the last day still owed, or that today's was given. */
function PeopleRightTodayRow({ plan, title, today, last, linked = true }: Omit<ISlipsRowProps, 'makeUp'>) {
  const styles = useStyles(makeStyles);
  const setStore = usePracticeStore((s) => s.setStore);
  const open = useCallback(() => router.push(`/practice/plan/${plan.id}`), [plan.id]);
  const settled = peopleRightDay(plan, today) === 'clear';
  const owed = rightToGive(plan, today);
  const given = madeUpOn(plan, today);
  return (
    <View style={[styles.row, last && styles.last]}>
      {linked ? (
        <View style={[styles.line, settled && styles.settled]}>
          <IconLead icon={HeartHandshake} />
          <View style={styles.body}>
            <RowBody title={title} settled={settled} onPress={open} />
          </View>
        </View>
      ) : null}
      <View style={linked ? styles.answers : styles.answersAlone}>
        <PeopleRightChoice plan={plan} title={title} date={today} today={today} />
        {given ? <MadeUpLine madeUp={given} date={today} onUndo={() => setStore((s) => updatePlan(s, plan.id, (p) => unmarkMadeUp(p, today)))} /> : null}
        {owed ? <RightToGiveAction plan={plan} title={title} date={owed} today={today} /> : null}
      </View>
    </View>
  );
}
