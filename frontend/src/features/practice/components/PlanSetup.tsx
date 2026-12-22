'use client';

import { useCallback, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  addHabitLoop,
  addSelfMessage,
  ANCHOR_LABELS,
  catalogUnitMinutes,
  chosenUnitMinutes,
  cleanCustomHabitTitle,
  cleanSelfMessage,
  CUSTOM_HABIT_KEY,
  CUSTOM_HABIT_UNITS,
  type CustomHabitUnit,
  customHabitTemplate,
  defaultHabitKey,
  EBB_AMOUNT,
  estimatedMinutes,
  hasOwnTime,
  isTimeless,
  isPrayerAnchor,
  MAX_HABIT_MINUTES,
  MAX_LOOP_TEXT,
  SELF_MESSAGE_MAX_LENGTH,
  SELF_MESSAGES_MAX,
  setMinimum,
  startEbb,
  updateSettings,
  upsertPlan,
  type Plan,
  timeQuestionFor,
  weekPeakLoad,
  LADDER,
  MAX_DAY_SLIPS,
} from '@thekra/practice-core';
import { formatDigits } from '@/lib/format/digits';
import { updateHeart } from '@/lib/practice/heart-store';
import { updateStore } from '@/lib/practice/local-store';
import { usePrayerTimesToday } from '@/lib/practice/screen-stores';
import { isEbbDay, isMethodHabit, planFromHabit, withMethod, type Distance, type PlanChoice } from '@/lib/practice/plans';
import { isPeriodicTemplate } from '@/lib/practice/limits';
import { planWeekdays, withWeekdays } from '@/lib/practice/days';
import { newUuid } from '@/lib/practice/ids';
import { slotProblem, suitableAnchors } from '@/lib/practice/windows';
import type { PracticeHabit } from '@/lib/types/practice';
import { z } from '@/lib/zod';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useFocusOnChange } from '../hooks/useFocusOnChange';
import { useHeart } from '../hooks/useHeart';
import { useMinutesText } from '../hooks/useMinutesText';
import { usePracticeCatalog } from '../hooks/usePracticeCatalog';
import { useStepHistory } from '../hooks/useStepHistory';
import { FirstHabitFinish } from './add/FirstHabitFinish';
import { OwnHabitDialog } from './add/OwnHabitDialog';
import {
  AmountFields,
  SlipTargetFields,
  WorshipTargetFields,
  AmountTips,
  EstimateField,
  HabitChoices,
  HardDayFields,
  LoadCheck,
  ReviewRows,
  StrategyLine,
  useSlotsText,
  type ReviewRow,
} from './add/AddFields';
import { amountLabel } from './amount-label';
import { DayChips } from './DayChips';
import { StoryLine } from './hub/KnowledgeCards';
import { PeopleRightsRuling } from './PeopleRightsRuling';
import { SlotChips, useWindowRange, WindowLine } from './SlotPicker';
import { StepFrame, type StepAction } from './steps/StepFrame';

/**
 * The five steps of «أضف عادة» (owner 2026-12-11; docs/research/ui-alternatives/reports/القضاء ونماذج الإضافة.md, the
 * app's stepper): one question a step. A periodic act has no «يوم صعب» (a reminder, not a commitment), and a habit with
 * nothing to ask in «القدر» (one start for everyone, no lower amount, no time of its own) skips it (owner round 8, W4).
 * A catalog habit with no time at all (الصدق، الابتسامة) asks neither «الوقت» nor «يوم صعب»: from «العادة» it goes to
 * «القدر» when that asks something, else straight to «المراجعة» to be created (owner notes on #56, item 5).
 */
/** «هدفك» for an act of worship with no ceiling goes up to the ladder's last step. */
const MAX_LADDER = LADDER[LADDER.length - 1] ?? 1;

const STEPS = ['what', 'time', 'amount', 'hardDay', 'review'] as const;
type AddStep = (typeof STEPS)[number];
const DEFAULT_SLOT = '10:00';
const DISTANCES = ['far', 'near'] as const;

interface PlanSetupProps {
  habits: readonly PracticeHabit[];
  existing: readonly Plan[];
  /** A habit key to start with already chosen (ignored when unknown or already a plan). */
  preselected?: string | null;
  freeMinutes: number | undefined;
  today: string;
  onDone: () => void;
  onCancel?: () => void;
  /** Called just before the first habit is saved, so the parent keeps this setup open for its last screen. */
  onFirstPlan?: () => void;
}

/** The steps for `habit` at `distance` (see {@link STEPS}); every step while no habit is chosen yet. */
function stepsFor(habit: PracticeHabit | undefined, distance: Distance): readonly AddStep[] {
  if (!habit) return STEPS;
  // A habit of leaving a sin asks its count and near target (people's rights: what is owed, and no number), and has no «يوم صعب» (nothing to lighten in it).
  if (habit.slips) return STEPS.filter((s) => s !== 'time' && s !== 'hardDay');
  const periodic = isPeriodicTemplate(habit);
  const ownTime = hasOwnTime(habit);
  const timeless = !periodic && habit.key !== CUSTOM_HABIT_KEY && isTimeless(habit);
  const start = habit.ceiling !== undefined ? Math.min(habit.start[distance], habit.ceiling) : habit.start[distance];
  // «منهجية الزلّات»: a daily act of worship that can be more than once asks «عددك الآن» and «هدفك».
  const asksTarget = isMethodHabit(habit) && !habit.generic && (habit.ceiling ?? MAX_LADDER) > 1;
  const amountAsks = habit.start.far !== habit.start.near || start > 1 || ownTime || asksTarget;
  return STEPS.filter(
    (s) => (s !== 'time' || !timeless) && (s !== 'hardDay' || (!periodic && !timeless)) && (s !== 'amount' || amountAsks),
  );
}

/** A habit's suggested times and days: what «الوقت» opens on, and what «احفظ بالمقترح» keeps. */
function suggestedSchedule(habit: Pick<PracticeHabit, 'defaultSlots' | 'defaultRule'> | undefined): { slots: string[]; days: number[] | null } {
  if (!habit) return { slots: [], days: null };
  const slots = habit.defaultSlots.filter(Boolean);
  return { slots: slots.length > 0 ? slots : [DEFAULT_SLOT], days: planWeekdays({}, habit.defaultRule) };
}

/**
 * «أضف عادة»: «العادة» («اختر لي» picks one) → «الوقت» (after which prayer, or a time, and the days; a periodic act asks
 * «وقت التذكير» instead (owner 2026-12-21; was «متى نذكّرك») and its window reads as the reminder's time; the first prayer
 * chosen fills the habit loop's «بعد ماذا»; «احفظ بالمقترح» goes to the review) → «القدر» (far/near → a very small
 * start, «القدر الأدنى») → «يوم صعب» (optional, not for a periodic act: «إذا منعك شيء» and a line to oneself) →
 * «المراجعة» (each row opens its step; the free minutes are asked here and saved only with the habit). Every step
 * after the first already holds a valid value. «السابق» keeps what was entered. After the FIRST habit only: the two
 * switches «نية اليوم» and «المحاسبة المسائية» and, once, «حلقة العادة» and «الاستمرار». The limit of 3 is checked
 * before this opens (AddHabitFlow). «إضافة أخرى» under the list (owner 2026-12-21) asks a habit's name and unit in a dialog,
 * then runs the same steps on practice-core `customHabitTemplate` (no evidence, no deed page).
 */
export function PlanSetup({ habits, existing, preselected, freeMinutes, today, onDone, onCancel, onFirstPlan }: PlanSetupProps) {
  const t = useTranslations('practice.onboarding');
  const tSetup = useTranslations('practice.setup');
  const tAdd = useTranslations('practice.addFlow');
  const tStrategy = useTranslations('practice.strategies');
  const tRights = useTranslations('practice.rights');
  const rightsRuling = usePracticeCatalog().data?.sinPrograms.common.peopleRightsRuling;
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const english = locale === 'en';
  const heart = useHeart();
  const prayer = usePrayerTimesToday();
  const range = useWindowRange();
  const slotsText = useSlotsText();
  const minutesText = useMinutesText();
  const firstHabit = existing.length === 0;
  const available = useMemo(() => habits.filter((habit) => !existing.some((plan) => (plan.habitKey ?? plan.id) === habit.key)), [habits, existing]);
  const preselectedOk = preselected && available.some((habit) => habit.key === preselected) ? preselected : null;
  const stepHistory = useStepHistory<AddStep>(
    preselectedOk ? (stepsFor(available.find((h) => h.key === preselectedOk), 'far')[1] ?? 'review') : 'what',
    STEPS,
  );
  const step = stepHistory.step;
  /** The first habit is saved; whether its last screen has cards is kept, as the saved habit leaves the choices. */
  const [finished, setFinished] = useState<{ hasCards: boolean } | null>(null);
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  // «العادة»'s search, kept here so «إضافة أخرى» beside the title opens on it.
  const [query, setQuery] = useState('');
  const headingRef = useFocusOnChange<HTMLHeadingElement>(step);
  const messagesFull = (heart?.messages?.length ?? 0) >= SELF_MESSAGES_MAX;
  // The chosen habit: a catalog one, or the member's own named one («عادة ليست في القائمة»).
  const habitOfChoice = useCallback(
    (v: { habitKey: string; ownTitle: string; ownUnit: CustomHabitUnit }): PracticeHabit | undefined =>
      v.habitKey === CUSTOM_HABIT_KEY ? customHabitTemplate(v.ownTitle, v.ownUnit) : available.find((h) => h.key === v.habitKey),
    [available],
  );

  const schema = useMemo(
    () =>
      z
        .object({
          habitKey: z.string().min(1, tSetup('errors.chooseOne')),
          ownTitle: z.string(),
          ownUnit: z.enum(CUSTOM_HABIT_UNITS),
          slots: z.array(z.string()),
          days: z.array(z.number()).min(1).nullable(),
          distance: z.enum(DISTANCES),
          minimum: z.number().nullable(),
          // «وقتها المتوقع» as typed; null while the estimate is left as offered.
          minutes: z.string().nullable(),
          ifThen: z.string().max(MAX_LOOP_TEXT),
          message: z.string().max(SELF_MESSAGE_MAX_LENGTH),
          free: z.number().nullable(),
          // «منهجية الزلّات»: «عددك الآن» and «هدفك», as typed (digits); null while left as offered.
          current: z.string().nullable(),
          target: z.string().nullable(),
        })
        .superRefine((v, ctx) => {
          if (v.habitKey === CUSTOM_HABIT_KEY && cleanCustomHabitTitle(v.ownTitle) === null) {
            ctx.addIssue({ code: 'custom', path: ['ownTitle'], message: tAdd('own.required') });
          }
          const habit = habitOfChoice(v);
          if (!habit) return;
          // «وقتها المتوقع» (owner round 8, W2): at least one minute, at most 180, and the limit is not named.
          if (hasOwnTime(habit) && v.minutes !== null) {
            const typed = /^\d+$/.test(v.minutes) ? Number(v.minutes) : 0;
            if (typed === 0) ctx.addIssue({ code: 'custom', path: ['minutes'], message: tAdd('estimate.required') });
            else if (typed > MAX_HABIT_MINUTES) ctx.addIssue({ code: 'custom', path: ['minutes'], message: tAdd('estimate.tooMuch') });
          }
          // People's rights are not measured by a number: nothing is asked (owner, 2026-12-22).
          if (habit.slips && habit.slips.category !== 'haqq_ibad') {
            const current = v.current === null || v.current === '' ? null : Number(v.current);
            if (current === null || current > MAX_DAY_SLIPS) ctx.addIssue({ code: 'custom', path: ['current'], message: tAdd('method.currentRequired') });
            else if (current > 0 && (v.target === '' || Number(v.target ?? 0) >= current)) {
              ctx.addIssue({ code: 'custom', path: ['target'], message: tAdd('method.targetBelow') });
            }
          }
          if (v.slots.length === 0) ctx.addIssue({ code: 'custom', path: ['slots'], message: tAdd('errors.noSlots') });
          else if (habit.window && v.slots.some((s) => slotProblem(s, habit.window, prayer))) {
            ctx.addIssue({ code: 'custom', path: ['slots'], message: tSetup('errors.outside', { range: range(habit.window) }) });
          }
        }),
    [habitOfChoice, prayer, range, tAdd, tSetup],
  );
  type Values = z.infer<typeof schema>;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      habitKey: preselectedOk ?? '',
      ownTitle: '',
      ownUnit: 'times',
      ...suggestedSchedule(available.find((h) => h.key === preselectedOk)),
      distance: 'far',
      minimum: null,
      minutes: null,
      ifThen: '',
      message: '',
      free: null,
      current: null,
      target: null,
    },
  });
  const values = useWatch({ control: form.control }) as Values;
  const [openingValues] = useState(() => JSON.stringify(form.getValues()));
  const habit = habitOfChoice(values);
  const periodic = isPeriodicTemplate(habit);
  // العمل الدوري وعادات أبواب الخير العامة يُذكَّر بها ولا تُعمل في ساعة (الصيام ليس «بعد صلاة»، ولا الإخلاص).
  const timeQuestion = habit ? timeQuestionFor(habit) : 'afterPrayer';
  const reminder = timeQuestion === 'reminder';
  // «بلا وقت» (owner 2026-12-22): no step, no row and no prayer for its time; it is counted in the evening.
  const timeless = habit !== undefined && !periodic && habit.key !== CUSTOM_HABIT_KEY && isTimeless(habit);
  // أكثر العادات قدرها في البداية واحد بعُد صاحبها عنها أو قرُب، فلا معنى لسؤال القرب فيها.
  const sameStart = habit ? habit.start.far === habit.start.near : false;
  const offeredStart = habit ? (habit.ceiling !== undefined ? Math.min(habit.start[values.distance], habit.ceiling) : habit.start[values.distance]) : 1;
  // «منهجية الزلّات»: a daily act of worship asks «هدفك» (his own choice) instead of far / near; a sin is always one a day.
  const method = isMethodHabit(habit);
  const worshipMethod = method && !habit?.slips && !habit?.generic;
  const current = values.current === null || values.current === '' ? undefined : Number(values.current);
  const startAmount = habit?.slips ? 1 : worshipMethod && values.target !== null ? Number(values.target) : offeredStart;
  const isRight = habit?.slips?.category === 'haqq_ibad';
  const slipTarget = values.target !== null && values.target !== '' ? Number(values.target) : 0;
  const chosenMinimum = Math.min(values.minimum ?? Math.min(startAmount, EBB_AMOUNT), startAmount);
  // «وقتها المتوقع» (owner 2026-12-21): our estimate for the start amount, kept or changed. Only a habit with a time of its
  // own asks it: a minutes habit is its own time, and one without an estimate shows no field at all (owner round 8, W4, W8).
  const ownTime = habit !== undefined && hasOwnTime(habit);
  // «القدر» asks the distance, the lower amount or the time; with none of them it is skipped.
  const steps = stepsFor(habit, values.distance);
  const amountAsks = steps.includes('amount');
  const estimate = habit && ownTime ? estimatedMinutes(habit.unit, catalogUnitMinutes(habit.unitSeconds), startAmount) : 0;
  const typedMinutes = values.minutes !== null && /^\d+$/.test(values.minutes) ? Number(values.minutes) : null;
  const unitMinutes = habit ? chosenUnitMinutes(habit.unit, habit.unitSeconds, typedMinutes, startAmount) : undefined;
  const words = (n: number) => (habit ? amountLabel(n, habit.unit, english ? habit.unitLabelEn : habit.unitLabelAr, english, habit.rakah) : String(n));
  const title = habit ? (english ? habit.titleEn : habit.titleAr) : '';
  const set = <K extends keyof Values>(key: K, value: Values[K]) => form.setValue(key, value as never, { shouldValidate: form.formState.errors[key] !== undefined });

  function choose(key: string) {
    if (key === values.habitKey) return;
    const schedule = suggestedSchedule(habitOfChoice({ ...form.getValues(), habitKey: key }));
    form.reset({ ...form.getValues(), habitKey: key, ...schedule, minimum: null, minutes: null });
  }

  /** «إضافة أخرى»: the named habit is chosen and the flow moves on to its time. */
  function confirmOwn(ownTitle: string, ownUnit: CustomHabitUnit) {
    const schedule = suggestedSchedule(customHabitTemplate(ownTitle, ownUnit));
    form.reset({ ...form.getValues(), habitKey: CUSTOM_HABIT_KEY, ownTitle, ownUnit, ...schedule, minimum: null, minutes: null });
    stepHistory.go('time');
  }

  const stepAfter = (s: AddStep): AddStep => steps[steps.indexOf(s) + 1] ?? 'review';
  const stepBefore = (s: AddStep): AddStep | null => steps[steps.indexOf(s) - 1] ?? null;

  async function goFrom(s: AddStep, to: AddStep = stepAfter(s)) {
    const fields: (keyof Values)[] = s === 'what' ? ['habitKey', 'ownTitle'] : s === 'time' ? ['slots', 'days'] : s === 'amount' ? ['minutes', 'current', 'target'] : [];
    if (fields.length === 0 || (await form.trigger(fields))) stepHistory.go(to);
  }

  /** Chooses `key` and opens the step after «العادة» for it. */
  function chooseAndGo(key: string) {
    choose(key);
    const v = form.getValues();
    stepHistory.go(stepsFor(habitOfChoice(v), v.distance)[1] ?? 'review');
  }

  function pickForMe() {
    const chosen = values.habitKey === CUSTOM_HABIT_KEY ? '' : values.habitKey;
    const key = chosen || defaultHabitKey(available.map((h) => h.key));
    if (!key) return;
    chooseAndGo(key);
  }

  /** The plan's choices: far / near, or «عددك الآن» and «هدفك» for a method habit. */
  function choiceOf(slots: string[]): PlanChoice {
    const days = values.days?.length ?? 7;
    const chosen = method ? { amount: worshipMethod ? startAmount : undefined, current, target: habit?.slips ? slipTarget : undefined } : {};
    return { distance: values.distance, slots, activeDaysPerWeek: days, unitMinutes, ...chosen };
  }

  function create() {
    if (!habit) return;
    const slots = values.slots;
    let plan = planFromHabit(habit, choiceOf(slots), today);
    if (values.days) plan = withWeekdays(plan, values.days);
    if (!habit.slips) plan = setMinimum(plan, Math.min(chosenMinimum, plan.amount));
    plan = withMethod(plan, habit, today, current);
    // The first prayer chosen in «الوقت» is the loop's «بعد ماذا»; «يوم صعب» gives its «إذا منعك شيء».
    const anchor = slots.find(isPrayerAnchor);
    const cue = anchor ? ANCHOR_LABELS[locale][anchor] : '';
    const ifThen = periodic ? '' : values.ifThen.trim();
    if (cue || ifThen) {
      plan = addHabitLoop(plan, newUuid(), { cue, craving: '', routine: title, reward: '', ...(ifThen ? { ifThen } : {}) });
    }
    if (firstHabit) onFirstPlan?.();
    // On a «يومي ثقيل» day the new habit is lightened too, so the day stays light and the toggle stays on.
    updateStore((store) => {
      const withPlan = upsertPlan(store, !habit.slips && isEbbDay(store.plans, today) ? startEbb(plan, today) : plan);
      return values.free !== null && freeMinutes === undefined ? updateSettings(withPlan, { freeMinutesPerDay: values.free }) : withPlan;
    });
    // The optional line to oneself joins «رسائلي إلى نفسي», tied to this habit.
    if (!periodic && cleanSelfMessage(values.message) && !messagesFull) updateHeart((h) => addSelfMessage(h, { id: newUuid(), text: values.message, planId: plan.id }));
    if (firstHabit) setFinished({ hasCards: !isRight });
    else {
      toast.success(tSetup('added', { title }));
      onDone();
    }
  }

  if (finished) return <FirstHabitFinish hasCards={finished.hasCards} onDone={onDone} />;

  // «السابق» يرجع في سجل المتصفح كزرّ الرجوع فيه؛ و«إلغاء» على الخطوة الأولى يسأل قبل الخروج إن أُدخل شيء.
  const back = (s: AddStep): StepAction | null => {
    const before = stepBefore(s);
    if (before) return { label: tSetup('back'), onClick: () => stepHistory.back() || stepHistory.go(before) };
    if (!onCancel) return null;
    const hasInput = JSON.stringify(form.getValues()) !== openingValues;
    return { label: tSetup('cancel'), onClick: hasInput ? () => setConfirmingLeave(true) : onCancel };
  };
  const leaveDialog = onCancel ? (
    <ConfirmDialog
      open={confirmingLeave}
      onOpenChange={setConfirmingLeave}
      title={tAdd('leave.title')}
      description={tAdd('leave.body')}
      confirmLabel={tAdd('leave.confirm')}
      cancelLabel={tAdd('leave.stay')}
      icon={null}
      onConfirm={onCancel}
    />
  ) : null;
  const suggested: StepAction = { label: tAdd('saveSuggested'), onClick: () => void goFrom(step, 'review') };
  const frame = { steps, step, labelOf: (s: AddStep) => (isRight && s === 'amount' ? tRights('step') : tAdd(`steps.${s}`)), label: tAdd('steps.label'), headingRef, nextLabel: tSetup('next'), back: back(step) };

  if (step === 'what' || !habit) {
    return (
      <StepFrame
        {...frame}
        step="what"
        back={back('what')}
        title={t('what.title')}
        titleAction={
          <OwnHabitDialog
            initialName={query.trim() || values.ownTitle}
            initialUnit={values.ownUnit}
            onConfirm={confirmOwn}
            habits={habits}
            isTaken={(key) => !available.some((h) => h.key === key)}
            onChooseHabit={chooseAndGo}
          />
        }
        lead={t('what.hint')}
        example={t('what.example')}
        onNext={() => void goFrom('what')}
        secondary={available.length > 0 ? { label: tAdd('pickForMe'), onClick: pickForMe } : null}
        stickyActions
      >
        {firstHabit ? <StoryLine moment="lateStart" /> : null}
        {available.length === 0 ? <p>{tSetup('allChosen')}</p> : null}
        <HabitChoices
          habits={available}
          value={values.habitKey}
          onChange={choose}
          query={query}
          onQuery={setQuery}
          error={form.formState.errors.habitKey?.message}
          own={{ title: values.ownTitle, unit: values.ownUnit }}
        />
        {leaveDialog}
      </StepFrame>
    );
  }

  if (step === 'time') {
    // صلاة الجماعة (catalog `beforePrayer`): the prayers themselves are chosen, and it is reminded before them.
    const beforePrayer = habit.beforePrayer === true;
    const timeTitle = beforePrayer
      ? tAdd('beforePrayerTitle')
      : reminder
        ? tAdd('reminderTitle', { habit: title })
        : timeQuestion === 'afterPrayer'
          ? tStrategy('items.anchor-prayer.ask', { habit: title })
          : tAdd('timeTitle', { habit: title });
    return (
      <StepFrame
        {...frame}
        eyebrow={title}
        title={timeTitle}
        lead={beforePrayer ? tAdd('beforePrayerLead') : reminder ? tAdd('reminderLead') : undefined}
        example={reminder ? undefined : habit.window ? ((english ? habit.timeHintEn : habit.timeHintAr) ?? range(habit.window)) : t('when.example')}
        onNext={() => void goFrom('time')}
        secondary={suggested}
      >
        {timeQuestion === 'afterPrayer' && !beforePrayer ? <StrategyLine idea={tStrategy('items.anchor-prayer.idea')} /> : null}
        <WindowLine window={habit.window} prayer={prayer} reminder={reminder} />
        <SlotChips
          legend={t('slots')}
          value={values.slots}
          onChange={(slots) => set('slots', slots)}
          anchors={suitableAnchors(habit)}
          prayer={prayer}
          defaultTime={habit.defaultSlots.find((s) => !isPrayerAnchor(s)) ?? DEFAULT_SLOT}
          error={form.formState.errors.slots?.message ?? null}
          beforePrayer={habit.beforePrayer}
        />
        {values.days ? <DayChips value={values.days} onChange={(days) => set('days', days)} legend={tSetup('days')} /> : null}
      </StepFrame>
    );
  }

  if (step === 'amount' && isRight) {
    return (
      <StepFrame {...frame} eyebrow={title} title={tRights('owed')} lead={tRights('lead')} onNext={() => void goFrom('amount')}>
        {rightsRuling ? <PeopleRightsRuling ruling={rightsRuling} /> : null}
      </StepFrame>
    );
  }

  if (step === 'amount' && habit.slips) {
    const slip = english ? habit.slips.en : habit.slips.ar;
    return (
      <StepFrame {...frame} eyebrow={title} title={tAdd('method.slipsTitle')} onNext={() => void goFrom('amount')}>
        <SlipTargetFields
          slip={slip}
          current={values.current ?? ''}
          onCurrent={(v) => form.setValue('current', v, { shouldValidate: form.formState.isSubmitted || form.formState.errors.current !== undefined })}
          target={values.target ?? '0'}
          onTarget={(v) => set('target', v)}
          currentError={form.formState.errors.current?.message}
          targetError={form.formState.errors.target?.message}
        />
      </StepFrame>
    );
  }

  if (step === 'amount' && worshipMethod) {
    return (
      <StepFrame {...frame} eyebrow={title} title={tAdd('method.worshipTitle')} onNext={() => void goFrom('amount')} secondary={suggested}>
        <AmountTips near={(current ?? 0) > 0} />
        <WorshipTargetFields
          current={current ?? 0}
          onCurrent={(n) => set('current', String(n))}
          target={startAmount}
          onTarget={(n) => form.reset({ ...form.getValues(), target: String(n), minimum: null, minutes: null })}
          cap={habit.ceiling ?? MAX_LADDER}
          amountLabel={words}
          minimum={chosenMinimum}
          onMinimum={(n) => set('minimum', n)}
        />
        {ownTime ? (
          <EstimateField value={values.minutes} estimate={estimate} onChange={(v) => set('minutes', v)} error={form.formState.errors.minutes?.message} />
        ) : null}
      </StepFrame>
    );
  }

  if (step === 'amount') {
    const near = values.distance === 'near';
    return (
      <StepFrame
        {...frame}
        eyebrow={title}
        title={sameStart ? tAdd('sameStartTitle') : tSetup('distanceQuestion')}
        onNext={() => void goFrom('amount')}
        secondary={suggested}
      >
        {/* «قريب منها» يبني على ما عنده، و«بعيد عنها» يبدأ صغيرًا جدًا (صاحب المشروع، 2026-12-20)؛ والنصائح قائمة واحدة (W10). */}
        <AmountTips near={!sameStart && near} />
        <AmountFields
          sameStart={sameStart}
          distance={values.distance}
          onDistance={(d) => form.reset({ ...form.getValues(), distance: d, minimum: null, minutes: null })}
          startLabel={words(startAmount)}
          amountLabel={words}
          startAmount={startAmount}
          minimum={chosenMinimum}
          onMinimum={(n) => set('minimum', n)}
        />
        {ownTime ? (
          <EstimateField
            value={values.minutes}
            estimate={estimate}
            onChange={(v) => set('minutes', v)}
            error={form.formState.errors.minutes?.message}
          />
        ) : null}
      </StepFrame>
    );
  }

  if (step === 'hardDay') {
    const skip = () => {
      set('ifThen', '');
      set('message', '');
      stepHistory.go('review');
    };
    return (
      <StepFrame {...frame} eyebrow={title} title={tAdd('hardDay.title')} lead={tAdd('hardDay.lead')} onNext={() => stepHistory.go('review')} secondary={{ label: t('skip'), onClick: skip }}>
        <HardDayFields ifThen={values.ifThen} onIfThen={(v) => set('ifThen', v)} message={values.message} onMessage={(v) => set('message', v)} messagesFull={messagesFull} />
      </StepFrame>
    );
  }

  /** «عددك الآن» and, for a sin, «هدفك القريب» with its final goal. */
  function methodRows(amountStep: AddStep | undefined): ReviewRow<AddStep>[] {
    if (!habit?.slips) return worshipMethod && amountStep ? [{ label: tAdd('method.currentWorship'), value: current ? words(current) : tAdd('method.none'), step: amountStep }] : [];
    if (isRight) return [];
    return [{ label: tAdd('method.currentSlips'), value: formatDigits(current ?? 0), step: 'amount' }, { label: tAdd('method.targetSlips'), value: formatDigits(slipTarget ?? 0), step: 'amount' }];
  }

  const free = freeMinutes ?? values.free;
  const draft = planFromHabit(habit, choiceOf(values.slots), today, 'preview');
  const preview = values.days ? withWeekdays(draft, values.days) : draft;
  const withPreview = [...existing, isEbbDay(existing, today) ? startEbb(preview, today) : preview];
  // A plan without a rule of its own follows its catalog habit's default rhythm (as on «اليوم»).
  const load = weekPeakLoad(withPreview, today, (p) => habits.find((h) => h.key === p.habitKey)?.defaultRule);
  const ownMinutes = estimatedMinutes(habit.unit, unitMinutes, startAmount);
  const days = values.days === null ? tAdd('review.suggestedDays') : values.days.length === 7 ? tAdd('review.everyDay') : tAdd('review.daysCount', { count: values.days.length, n: formatDigits(values.days.length) });
  const message = periodic ? '' : values.message.trim();
  // With no «القدر» step the amount rows only read; there is nothing to change there.
  const amountStep = amountAsks ? ('amount' as const) : undefined;
  const rows: (ReviewRow<AddStep> | null)[] = [
    { label: tAdd('review.habit'), value: title, step: 'what' },
    timeless ? null : { label: reminder ? t('slots') : tAdd('review.times'), value: slotsText(values.slots, habit.beforePrayer), step: 'time' },
    { label: tAdd('review.days'), value: days, step: timeless ? undefined : 'time' },
    ...methodRows(amountStep),
    habit.slips ? null : { label: tAdd(worshipMethod ? 'method.targetWorship' : 'review.amount'), value: words(startAmount), step: amountStep },
    startAmount > 1 ? { label: tAdd('minimum'), value: words(chosenMinimum), step: amountStep } : null,
    ownTime ? { label: tAdd('review.time'), value: minutesText(ownMinutes), step: amountStep } : null,
    !periodic && values.ifThen.trim() ? { label: t('loop.ifThen'), value: values.ifThen.trim(), step: 'hardDay' } : null,
    message ? { label: tAdd('message.title'), value: message, step: 'hardDay' } : null,
  ];
  return (
    <StepFrame {...frame} eyebrow={title} title={tAdd('review.title')} lead={tAdd('review.hint')} nextLabel={tAdd('save')} last onNext={create}>
      <ReviewRows rows={rows.filter((r): r is ReviewRow<AddStep> => r !== null)} onJump={stepHistory.go} />
      {/* A habit of leaving a sin takes no time: the free minutes mean nothing for it. */}
      {habit.slips ? null : (
        <LoadCheck
          free={free ?? null}
          asked={freeMinutes !== undefined}
          onFree={(m) => set('free', m)}
          load={load}
          onLower={amountAsks && ownMinutes > 0 ? () => stepHistory.go('amount') : undefined}
        />
      )}
    </StepFrame>
  );
}
