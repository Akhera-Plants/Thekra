/**
 * The steps of «أضف» after «العادة», drawn from the screen's draft (app/practice/add.tsx keeps the state and the save).
 * The current app: «القدر والوقت» · «رسالتك» · «المراجعة», as before. The trial layouts (reports/القضاء ونماذج الإضافة.md):
 * «الوقت» (with «احفظ بالمقترح») · «القدر» · «يوم صعب» (optional) · «المراجعة» (each row opens its step).
 */

import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CircleAlert } from 'lucide-react-native';
import { ANCHOR_LABELS, isPrayerAnchor, SELF_MESSAGE_MAX_LENGTH, startEbb, type LocalDate, type LocalTime, type Plan } from '@thekra/practice-core';
import { LoopQuestions } from '@/components/practice/PlanEditSheet';
import { useDisplayTime } from '@/components/practice/editors';
import { StepFrame } from '@/components/practice/steps/StepFrame';
import { pick, type CatalogHabit, type UiLocale } from '@/lib/practice/catalog-types';
import { activeDaysFrom, type AddStep, type LoopAnswers } from '@/lib/practice/habits-view';
import { heavyDayOn, planFromHabit, type Distance } from '@/lib/practice/plan-view';
import { today } from '@/lib/practice/practice-store';
import { formatAmount } from '@/lib/practice/reminders';
import { space, useStyles } from '@/theme';
import { Field, Notice, SectionDivider, SwitchRow, Text } from '@/ui';
import { AmountFields, HardDayFields, LoadCheck, ReviewRows, ScheduleFields, StrategyLine, type IReviewRow } from './AddFields';

const makeStyles = () => ({
  group: { gap: space.md },
});

interface IAddDraft {
  distance: Distance;
  slots: LocalTime[];
  weekdays: number[] | null;
  answers: LoopAnswers;
  minimum: number | null;
  message: string;
  intention: boolean;
  evening: boolean;
  /** The free minutes known (saved, or the trial review's answer not saved yet). */
  free: number | null;
}

interface IAddDraftSetters {
  distance: (d: Distance) => void;
  slots: (s: LocalTime[]) => void;
  weekdays: (days: number[]) => void;
  answers: (a: LoopAnswers) => void;
  minimum: (m: number | null) => void;
  message: (m: string) => void;
  intention: (v: boolean) => void;
  evening: (v: boolean) => void;
  free: (minutes: number) => void;
}

interface IAddStepBodyProps {
  steps: readonly AddStep[];
  step: AddStep;
  labelOf: (s: AddStep) => string;
  trial: boolean;
  habit: CatalogHabit;
  locale: UiLocale;
  plans: readonly Plan[];
  amount: number;
  floors: readonly number[];
  draft: IAddDraft;
  on: IAddDraftSetters;
  showFirstHabitSwitches: boolean;
  messagesFull: boolean;
  error: string | null;
  onStep: (s: AddStep) => void;
  onNext: () => void;
  onSave: () => void;
}

/** The plans with this one added, for the load check (in ebb on a heavy day, as it will be saved). */
function plansWithPreview(props: IAddStepBodyProps, d: LocalDate): Plan[] {
  const { habit, amount, draft, plans, locale } = props;
  const preview = planFromHabit({ id: 'preview', habit, amount, slots: draft.slots, activeDaysPerWeek: activeDaysFrom(draft.weekdays, 3), rule: habit.defaultRule, today: d, locale });
  return [...plans, heavyDayOn(plans, d) ? startEbb(preview, d) : preview];
}

export function AddStepBody(props: IAddStepBodyProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const show = useDisplayTime();
  const { steps, step, labelOf, trial, habit, locale, amount, floors, draft, on, error } = props;
  const title = pick(habit, 'title', locale);
  const unitFallback = { minutes: t('practice.units.minutes'), count: t('practice.units.count'), times: t('practice.units.times') };
  const amountLabel = (n: number) => formatAmount(n, habit.unit, habit, locale, unitFallback);
  const frame = { steps, step, labelOf, eyebrow: title, nextLabel: t('practice.add.next'), onNext: props.onNext };
  const scheduleIncomplete = draft.slots.length === 0 || (draft.weekdays !== null && draft.weekdays.length === 0);
  const timeHint = pick(habit, 'timeHint', locale);
  const whenExample = timeHint ? t('practice.add.timeHint', { hint: timeHint }) : habit.window ? undefined : t('practice.onboarding.when.example');
  const errorNotice = error ? (
    <Notice icon={CircleAlert} tone="destructive">
      {error}
    </Notice>
  ) : null;
  const amountFields = (
    <AmountFields distance={draft.distance} onDistance={on.distance} amount={amount} floors={floors} minimum={draft.minimum} onMinimum={on.minimum} amountLabel={amountLabel} />
  );
  const scheduleFields = <ScheduleFields window={habit.window} slots={draft.slots} onSlots={on.slots} weekdays={draft.weekdays} onWeekdays={on.weekdays} />;
  const loadCheck = <LoadCheck plans={plansWithPreview(props, today())} free={draft.free} today={today()} onChooseFree={on.free} />;

  if (step === 'time') {
    return (
      <StepFrame
        {...frame}
        title={t('practice.strategies.items.anchor-prayer.ask', { habit: title })}
        example={whenExample}
        nextDisabled={scheduleIncomplete}
        secondary={{ label: t('habitsHub.add.saveSuggested'), onPress: () => props.onStep('review'), disabled: scheduleIncomplete }}
      >
        <StrategyLine strategy="anchor-prayer" />
        {scheduleFields}
        {errorNotice}
      </StepFrame>
    );
  }
  if (step === 'amount' && trial) {
    return (
      <StepFrame {...frame} title={t('practice.add.distanceQuestion')} lead={t('motivations.habitLead')}>
        <StrategyLine strategy="start-tiny" />
        {amountFields}
      </StepFrame>
    );
  }
  if (step === 'amount') {
    return (
      <StepFrame {...frame} title={t('habitsHub.add.amountTitle')} lead={t('motivations.habitLead')} example={whenExample} nextDisabled={scheduleIncomplete}>
        <StrategyLine strategy="start-tiny" />
        {amountFields}
        <SectionDivider />
        <StrategyLine strategy="anchor-prayer" />
        {scheduleFields}
        <SectionDivider />
        <View style={styles.group}>
          <Text variant="heading" accessibilityRole="header">
            {t('habitsTab.loop.title')}
          </Text>
          <LoopQuestions value={draft.answers} onChange={on.answers} />
        </View>
        {loadCheck}
        {errorNotice}
      </StepFrame>
    );
  }
  if (step === 'hardDay') {
    const skip = () => {
      on.answers({ ...draft.answers, ifBlocked: '' });
      on.message('');
      props.onNext();
    };
    return (
      <StepFrame {...frame} title={t('habitsHub.add.hardDay.title')} lead={t('habitsHub.add.hardDay.lead')} secondary={{ label: t('practice.onboarding.skip'), onPress: skip }}>
        <HardDayFields
          ifBlocked={draft.answers.ifBlocked}
          onIfBlocked={(ifBlocked) => on.answers({ ...draft.answers, ifBlocked })}
          message={draft.message}
          onMessage={on.message}
          messagesFull={props.messagesFull}
        />
      </StepFrame>
    );
  }
  if (step === 'message') {
    const skip = () => {
      on.message('');
      props.onNext();
    };
    return (
      <StepFrame {...frame} title={t('habitsHub.add.messageTitle')} lead={t('habitsHub.add.messageLead')} secondary={{ label: t('practice.onboarding.skip'), onPress: skip }}>
        <Field label={t('habitsHub.add.messageLabel')} placeholder={t('habitsHub.add.messagePlaceholder')} value={draft.message} onChangeText={on.message} maxLength={SELF_MESSAGE_MAX_LENGTH} multiline />
        {props.messagesFull ? <Notice>{t('habitsHub.messages.full')}</Notice> : null}
      </StepFrame>
    );
  }

  // step === 'review'
  const lang = locale === 'en' ? 'en' : 'ar';
  const slotsText = draft.slots.map((s) => (isPrayerAnchor(s) ? ANCHOR_LABELS[lang][s] : show(s))).join(lang === 'ar' ? '، ' : ', ');
  const days = draft.weekdays ? t('habitsTab.plan.daysPerWeek', { days: t('practice.add.daysCount', { count: draft.weekdays.length }) }) : t('habitsHub.add.reviewDefaultDays');
  const message = draft.message.trim();
  const rows: (IReviewRow<AddStep> | null)[] = [
    { label: t('habitsHub.add.reviewHabit'), value: title, step: 'what' },
    trial ? { label: t('habitsHub.add.reviewTimes'), value: slotsText, step: 'time' } : null,
    { label: t('habitsHub.add.reviewStart'), value: amountLabel(amount), step: 'amount' },
    draft.minimum !== null ? { label: t('habitsHub.minimum.title'), value: amountLabel(draft.minimum), step: 'amount' } : null,
    { label: t('habitsHub.add.reviewDays'), value: days, step: 'time' },
    !trial && draft.answers.after ? { label: t('habitsTab.loop.after'), value: draft.answers.after } : null,
    draft.answers.ifBlocked ? { label: t('habitsTab.loop.ifBlocked'), value: draft.answers.ifBlocked, step: 'hardDay' } : null,
    message ? { label: t('habitsHub.add.messageLabel'), value: message, step: 'hardDay' } : null,
  ];
  return (
    <StepFrame {...frame} title={t('habitsHub.add.reviewTitle')} lead={t('habitsHub.add.reviewLead')} nextLabel={t('habitsHub.add.save')} onNext={props.onSave}>
      <ReviewRows rows={rows.filter((r): r is IReviewRow<AddStep> => r !== null)} onJump={trial ? props.onStep : undefined} />
      {trial ? loadCheck : null}
      {props.showFirstHabitSwitches ? (
        <View style={styles.group}>
          <SwitchRow label={t('practice.onboarding.intention')} hint={t('practice.onboarding.intentionHint')} value={draft.intention} onValueChange={on.intention} />
          <SwitchRow label={t('practice.onboarding.evening')} hint={t('practice.onboarding.eveningHint')} value={draft.evening} onValueChange={on.evening} />
        </View>
      ) : null}
      {errorNotice}
    </StepFrame>
  );
}
