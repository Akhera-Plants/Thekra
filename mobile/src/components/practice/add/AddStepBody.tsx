/**
 * The steps of «أضف» after «العادة», drawn from the screen's draft (app/practice/add.tsx keeps the state and the save;
 * reports/القضاء ونماذج الإضافة.md): «الوقت» (with «احفظ بالمقترح») · «القدر» · «يوم صعب» (optional) · «المراجعة» (each
 * row opens its step).
 */

import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CircleAlert } from 'lucide-react-native';
import { anchorLabel, estimatedMinutes, LADDER, isPrayerAnchor, startEbb, timeQuestionFor, weekPeakLoad, type LocalDate, type LocalTime, type Plan } from '@thekra/practice-core';
import { useDisplayTime } from '@/components/practice/editors';
import { RulingQuote } from '@/components/practice/sin/PeopleRightsRuling';
import { StepFrame } from '@/components/practice/steps/StepFrame';
import { usePracticeCatalog } from '@/lib/api/practice';
import { pick, type CatalogHabit, type UiLocale } from '@/lib/practice/catalog-types';
import { weekdaysToRule } from '@/lib/practice/format';
import { activeDaysFrom, type AddStep, type LoopAnswers } from '@/lib/practice/habits-view';
import { heavyDayOn, planFromHabit, setupEstimate, type Distance, type MethodDraft } from '@/lib/practice/plan-view';
import { today } from '@/lib/practice/practice-store';
import { formatAmount } from '@/lib/practice/reminders';
import { space, useStyles } from '@/theme';
import { Notice, SwitchRow } from '@/ui';
import { AmountFields, AmountTips, EstimateField, HardDayFields, LoadCheck, ReviewRows, ScheduleFields, SlipTargetFields, StrategyLine, WorshipTargetFields, type IReviewRow } from './AddFields';

const makeStyles = () => ({
  group: { gap: space.md },
});

/** عنوان خطوة «الوقت» لكل نوع من أسئلتها (`timeQuestionFor`). */
const TIME_TITLES = {
  reminder: 'habitsHub.add.reminderTitle',
  afterPrayer: 'practice.strategies.items.anchor-prayer.ask',
  when: 'habitsHub.add.timeTitle',
} as const;

interface IAddDraft {
  distance: Distance;
  slots: LocalTime[];
  weekdays: number[] | null;
  answers: LoopAnswers;
  minimum: number | null;
  message: string;
  intention: boolean;
  evening: boolean;
  /** The free minutes known (saved, or the review's answer not saved yet). */
  free: number | null;
  /** The free minutes are saved already: the review asks nothing. */
  freeAsked: boolean;
  /** «وقتها المتوقع» as typed; null while the estimate is left as offered. */
  minutes: string | null;
  /** «منهجية الزلّات»: «عددك الآن» and «هدفك» as typed or chosen; null while left as offered. */
  current: string | null;
  target: string | null;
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
  minutes: (text: string) => void;
  current: (text: string) => void;
  target: (text: string) => void;
}

interface IAddStepBodyProps {
  steps: readonly AddStep[];
  step: AddStep;
  labelOf: (s: AddStep) => string;
  habit: CatalogHabit;
  locale: UiLocale;
  plans: readonly Plan[];
  amount: number;
  floors: readonly number[];
  draft: IAddDraft;
  /** «منهجية الزلّات»: what «القدر» asks and whether it holds (plan-view `methodDraft`). */
  method: MethodDraft;
  on: IAddDraftSetters;
  showFirstHabitSwitches: boolean;
  messagesFull: boolean;
  error: string | null;
  onStep: (s: AddStep) => void;
  onNext: () => void;
  onSave: () => void;
}

/** The plans with this one added, for the load check (its days and time, in ebb on a heavy day, as it will be saved). */
function plansWithPreview(props: IAddStepBodyProps, d: LocalDate, unitMinutes: number | undefined): Plan[] {
  const { habit, amount, draft, plans, locale } = props;
  const rule = (draft.weekdays ? weekdaysToRule(draft.weekdays) : null) ?? habit.defaultRule;
  const preview = planFromHabit({ id: 'preview', habit, amount, slots: draft.slots, activeDaysPerWeek: activeDaysFrom(draft.weekdays, 7), rule, today: d, locale, unitMinutes });
  return [...plans, heavyDayOn(plans, d) ? startEbb(preview, d) : preview];
}

export function AddStepBody(props: IAddStepBodyProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const show = useDisplayTime();
  const ruling = usePracticeCatalog(props.locale).data?.sinPrograms.common.peopleRightsRuling;
  const { steps, step, labelOf, habit, locale, amount, floors, draft, on, error } = props;
  const title = pick(habit, 'title', locale);
  // العمل الدوري وعادات أبواب الخير العامة يُذكَّر بها ولا تُعمل في ساعة (الصيام ليس «بعد صلاة»، ولا الإخلاص).
  const timeQuestion = timeQuestionFor(habit);
  const reminder = timeQuestion === 'reminder';
  // أكثر العادات قدرها في البداية واحد بعُد صاحبها عنها أو قرُب، فلا معنى لسؤال القرب فيها.
  const sameStart = habit.start.far === habit.start.near;
  const unitFallback = { minutes: t('practice.units.minutes'), count: t('practice.units.count'), times: t('practice.units.times') };
  const amountLabel = (n: number) => formatAmount(n, habit.unit, habit, locale, unitFallback);
  // «وقتها المتوقع» (owner 2026-12-21): our estimate for the start amount, kept or changed. Only a habit with a time of its
  // own asks it: a minutes habit is its own time, and one without an estimate shows no field at all (owner round 8, W4, W8).
  const { estimate, problem: minutesProblem, unitMinutes } = setupEstimate(habit, amount, draft.minutes);
  const ownTime = estimate > 0;
  // «القدر» is skipped when it has nothing to ask (habits-view `addSteps`): its review rows then only read.
  const amountStep = steps.includes('amount') ? ('amount' as const) : undefined;
  const timeStep = steps.includes('time') ? ('time' as const) : undefined;
  const ownMinutes = estimatedMinutes(habit.unit, unitMinutes, amount);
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
    <AmountFields
      distance={draft.distance}
      onDistance={on.distance}
      amount={amount}
      floors={floors}
      minimum={draft.minimum}
      onMinimum={on.minimum}
      amountLabel={amountLabel}
      sameStart={sameStart}
    />
  );
  const scheduleFields = (
    <ScheduleFields window={habit.window} slots={draft.slots} onSlots={on.slots} weekdays={draft.weekdays} onWeekdays={on.weekdays} reminder={reminder} beforePrayer={habit.beforePrayer} />
  );
  const estimateField = ownTime ? (
    <EstimateField
      value={draft.minutes}
      estimate={estimate}
      onChange={on.minutes}
      error={minutesProblem === 'tooMuch' ? t('habitsHub.add.estimateTooMuch') : minutesProblem === 'required' ? t('habitsHub.add.estimateRequired') : null}
    />
  ) : null;
  const loadCheck = (
    <LoadCheck
      free={draft.free}
      asked={draft.freeAsked}
      onChooseFree={on.free}
      load={weekPeakLoad(plansWithPreview(props, today(), unitMinutes), today())}
      onLower={amountStep && ownMinutes > 0 ? () => props.onStep('amount') : undefined}
    />
  );

  if (step === 'time') {
    // صلاة الجماعة (catalog `beforePrayer`): the prayers themselves are chosen, and it is reminded before them.
    const beforePrayer = habit.beforePrayer === true;
    return (
      <StepFrame
        {...frame}
        title={beforePrayer ? t('habitsHub.add.beforePrayerTitle') : t(TIME_TITLES[timeQuestion], { habit: title })}
        lead={beforePrayer ? t('habitsHub.add.beforePrayerLead') : reminder ? t('habitsHub.add.reminderLead') : undefined}
        example={reminder ? undefined : whenExample}
        nextDisabled={scheduleIncomplete}
        secondary={{ label: t('habitsHub.add.saveSuggested'), onPress: () => props.onStep('review'), disabled: scheduleIncomplete }}
      >
        {timeQuestion === 'afterPrayer' && !beforePrayer ? <StrategyLine strategy="anchor-prayer" /> : null}
        {scheduleFields}
        {errorNotice}
      </StepFrame>
    );
  }
  // A habit of not wronging people has no number to ask (owner 2026-12-22): its step says what is due instead.
  if (step === 'amount' && habit.slips?.category === 'haqq_ibad') {
    return (
      <StepFrame {...frame} title={ruling ? pick(ruling, 'title', locale) : title} lead={t('habitsHub.peopleRights.setup')}>
        {ruling ? <RulingQuote ruling={ruling} /> : null}
      </StepFrame>
    );
  }
  if (step === 'amount' && habit.slips) {
    return (
      <StepFrame {...frame} title={t('habitsHub.add.method.slipsTitle')} nextDisabled={props.method.problem === 'currentRequired'}>
        <SlipTargetFields
          slip={locale === 'en' ? habit.slips.en : habit.slips.ar}
          current={draft.current ?? ''}
          onCurrent={on.current}
          target={props.method.shownTarget}
          onTarget={on.target}
          targetError={props.method.problem === 'targetBelow' ? t('habitsHub.add.method.targetBelow') : null}
        />
      </StepFrame>
    );
  }
  if (step === 'amount' && props.method.worship) {
    const current = props.method.counts.current ?? 0;
    return (
      <StepFrame {...frame} title={t('habitsHub.add.method.worshipTitle')} nextDisabled={minutesProblem !== null}>
        <AmountTips near={current > 0} />
        <WorshipTargetFields
          current={current}
          onCurrent={(n) => on.current(String(n))}
          target={amount}
          onTarget={(n) => on.target(String(n))}
          cap={habit.ceiling ?? LADDER[LADDER.length - 1] ?? 1}
          minimum={draft.minimum}
          onMinimum={on.minimum}
          amountLabel={amountLabel}
        />
        {estimateField}
      </StepFrame>
    );
  }
  if (step === 'amount') {
    // The tips are one list under a bulb (owner round 8, W10); «قريب منها» builds on what the member has.
    return (
      <StepFrame {...frame} title={t(sameStart ? 'practice.add.sameStartTitle' : 'practice.add.distanceQuestion')} nextDisabled={minutesProblem !== null}>
        <AmountTips near={!sameStart && draft.distance === 'near'} />
        {amountFields}
        {estimateField}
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
  // step === 'review'
  const lang = locale === 'en' ? 'en' : 'ar';
  const slotsText = draft.slots.map((s) => (isPrayerAnchor(s) ? anchorLabel(s, lang, habit.beforePrayer) : show(s))).join(lang === 'ar' ? '، ' : ', ');
  const days = draft.weekdays ? t('habitsTab.plan.daysPerWeek', { days: t('practice.add.daysCount', { count: draft.weekdays.length }) }) : t('habitsHub.add.reviewDefaultDays');
  const message = draft.message.trim();
  /** «عددك الآن» and, for a sin, «هدفك القريب». */
  function methodRows(): IReviewRow<AddStep>[] {
    const counts = props.method.counts;
    // A sin that wrongs people has no number at all.
    if (habit.slips?.category === 'haqq_ibad') return [];
    if (habit.slips) {
      const currentRow: IReviewRow<AddStep> = { label: t('habitsHub.add.method.currentSlips'), value: String(counts.current ?? 0), step: 'amount' };
      return [currentRow, { label: t('habitsHub.add.method.targetSlips'), value: String(counts.target ?? 0), step: 'amount' }];
    }
    if (!props.method.worship) return [];
    const current = counts.current ?? 0;
    return [{ label: t('habitsHub.add.method.currentWorship'), value: current > 0 ? amountLabel(current) : t('habitsHub.add.method.none'), step: amountStep }];
  }
  const rows: (IReviewRow<AddStep> | null)[] = [
    { label: t('habitsHub.add.reviewHabit'), value: title, step: 'what' },
    // «بلا وقت» (owner 2026-12-22): no row for a time it does not have.
    timeStep === undefined && !reminder ? null : { label: reminder ? t('practice.add.slots') : t('habitsHub.add.reviewTimes'), value: slotsText, step: timeStep },
    ...methodRows(),
    habit.slips ? null : { label: t(props.method.worship ? 'habitsHub.add.method.targetWorship' : 'habitsHub.add.reviewStart'), value: amountLabel(amount), step: amountStep },
    draft.minimum !== null ? { label: t('habitsHub.minimum.title'), value: amountLabel(draft.minimum), step: amountStep } : null,
    ownTime ? { label: t('habitsHub.add.reviewTime'), value: t('practice.duties.minutes', { count: ownMinutes }), step: amountStep } : null,
    { label: t('habitsHub.add.reviewDays'), value: days, step: timeStep },
    draft.answers.ifBlocked ? { label: t('habitsTab.loop.ifBlocked'), value: draft.answers.ifBlocked, step: 'hardDay' } : null,
    message ? { label: t('habitsHub.add.messageLabel'), value: message, step: 'hardDay' } : null,
  ];
  return (
    <StepFrame {...frame} title={t('habitsHub.add.reviewTitle')} lead={t('habitsHub.add.reviewLead')} nextLabel={t('habitsHub.add.save')} onNext={props.onSave}>
      <ReviewRows rows={rows.filter((r): r is IReviewRow<AddStep> => r !== null)} onJump={props.onStep} />
      {/* A habit of leaving a sin takes no time: the free minutes mean nothing for it. */}
      {habit.slips ? null : loadCheck}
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
