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
  cleanCustomHabitTitle,
  cleanSelfMessage,
  CUSTOM_HABIT_KEY,
  CUSTOM_HABIT_UNITS,
  type CustomHabitUnit,
  customHabitTemplate,
  dailyLoad,
  defaultHabitKey,
  EBB_AMOUNT,
  isPrayerAnchor,
  loadWarning,
  MAX_LOOP_TEXT,
  SELF_MESSAGE_MAX_LENGTH,
  SELF_MESSAGES_MAX,
  setMinimum,
  startEbb,
  updateSettings,
  upsertPlan,
  type Plan,
} from '@thekra/practice-core';
import { formatDigits } from '@/lib/format/digits';
import { updateHeart } from '@/lib/practice/heart-store';
import { updateStore } from '@/lib/practice/local-store';
import { usePrayerTimesToday } from '@/lib/practice/screen-stores';
import { isEbbDay, planFromHabit } from '@/lib/practice/plans';
import { isPeriodicTemplate } from '@/lib/practice/limits';
import { planWeekdays, withWeekdays } from '@/lib/practice/days';
import { newUuid } from '@/lib/practice/ids';
import { slotProblem, suitableAnchors } from '@/lib/practice/windows';
import type { PracticeHabit } from '@/lib/types/practice';
import { z } from '@/lib/zod';
import { useFocusOnChange } from '../hooks/useFocusOnChange';
import { useHeart } from '../hooks/useHeart';
import { FirstHabitFinish } from './add/FirstHabitFinish';
import { AmountFields, HabitChoices, HardDayFields, LoadCheck, OwnHabitFields, ReviewRows, StrategyLine, useSlotsText, type ReviewRow } from './add/AddFields';
import { amountLabel } from './amount-label';
import { DayChips } from './DayChips';
import { StoryLine } from './hub/KnowledgeCards';
import { SlotChips, useWindowRange, WindowLine } from './SlotPicker';
import { StepFrame, type StepAction } from './steps/StepFrame';

/**
 * The five steps of «أضف عادة» (owner 2026-12-11; docs/research/ui-alternatives/reports/القضاء ونماذج الإضافة.md, the
 * app's stepper): one question a step. A periodic act has no «يوم صعب» (a reminder, not a commitment).
 */
const STEPS = ['what', 'time', 'amount', 'hardDay', 'review'] as const;
type AddStep = (typeof STEPS)[number];
type Step = AddStep | 'finish';
const DEFAULT_SLOT = '08:00';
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

/** A habit's suggested times and days: what «الوقت» opens on, and what «احفظ بالمقترح» keeps. */
function suggestedSchedule(habit: Pick<PracticeHabit, 'defaultSlots' | 'defaultRule'> | undefined): { slots: string[]; days: number[] | null } {
  if (!habit) return { slots: [], days: null };
  const slots = habit.defaultSlots.filter(Boolean);
  return { slots: slots.length > 0 ? slots : [DEFAULT_SLOT], days: planWeekdays({}, habit.defaultRule) };
}

/**
 * «أضف عادة»: «العادة» («اختر لي» picks one) → «الوقت» (after which prayer, or a time, and the days; the first prayer
 * chosen fills the habit loop's «بعد ماذا»; «احفظ بالمقترح» goes to the review) → «القدر» (far/near → a very small
 * start, «القدر الأدنى») → «يوم صعب» (optional, not for a periodic act: «إذا منعك شيء» and a line to oneself) →
 * «المراجعة» (each row opens its step; the free minutes are asked here and saved only with the habit). Every step
 * after the first already holds a valid value. «السابق» keeps what was entered. After the FIRST habit only: the two
 * switches «نية اليوم» and «المحاسبة المسائية» and, once, «حلقة العادة» and «الاستمرار». The limit of 3 is checked
 * before this opens (AddHabitFlow). «عادة ليست في القائمة» (owner 2026-12-19) asks its name and unit in «العادة», then
 * runs the same steps on practice-core `customHabitTemplate` (no evidence, no deed page).
 */
export function PlanSetup({ habits, existing, preselected, freeMinutes, today, onDone, onCancel, onFirstPlan }: PlanSetupProps) {
  const t = useTranslations('practice.onboarding');
  const tSetup = useTranslations('practice.setup');
  const tAdd = useTranslations('practice.addFlow');
  const tStrategy = useTranslations('practice.strategies');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const english = locale === 'en';
  const heart = useHeart();
  const prayer = usePrayerTimesToday();
  const range = useWindowRange();
  const slotsText = useSlotsText();
  const firstHabit = existing.length === 0;
  const available = useMemo(() => habits.filter((habit) => !existing.some((plan) => (plan.habitKey ?? plan.id) === habit.key)), [habits, existing]);
  const preselectedOk = preselected && available.some((habit) => habit.key === preselected) ? preselected : null;
  const [step, setStep] = useState<Step>(preselectedOk ? 'time' : 'what');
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
          ifThen: z.string().max(MAX_LOOP_TEXT),
          message: z.string().max(SELF_MESSAGE_MAX_LENGTH),
          free: z.number().nullable(),
        })
        .superRefine((v, ctx) => {
          if (v.habitKey === CUSTOM_HABIT_KEY && cleanCustomHabitTitle(v.ownTitle) === null) {
            ctx.addIssue({ code: 'custom', path: ['ownTitle'], message: tAdd('own.required') });
          }
          const habit = habitOfChoice(v);
          if (!habit) return;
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
      ifThen: '',
      message: '',
      free: null,
    },
  });
  const values = useWatch({ control: form.control }) as Values;
  const habit = habitOfChoice(values);
  const periodic = isPeriodicTemplate(habit);
  const steps: readonly AddStep[] = periodic ? STEPS.filter((s) => s !== 'hardDay') : STEPS;
  const startAmount = habit ? (habit.ceiling !== undefined ? Math.min(habit.start[values.distance], habit.ceiling) : habit.start[values.distance]) : 1;
  const chosenMinimum = Math.min(values.minimum ?? Math.min(startAmount, EBB_AMOUNT), startAmount);
  const words = (n: number) => (habit ? amountLabel(n, habit.unit, english ? habit.unitLabelEn : habit.unitLabelAr, english, habit.rakah) : String(n));
  const title = habit ? (english ? habit.titleEn : habit.titleAr) : '';
  const set = <K extends keyof Values>(key: K, value: Values[K]) => form.setValue(key, value as never, { shouldValidate: form.formState.errors[key] !== undefined });

  function choose(key: string) {
    if (key === values.habitKey) return;
    const schedule = suggestedSchedule(habitOfChoice({ ...form.getValues(), habitKey: key }));
    form.reset({ ...form.getValues(), habitKey: key, ...schedule, minimum: null });
  }

  function chooseOwn(name?: string) {
    if (name !== undefined && values.ownTitle.trim() === '') form.setValue('ownTitle', cleanCustomHabitTitle(name) ?? '');
    choose(CUSTOM_HABIT_KEY);
  }

  const stepAfter = (s: AddStep): AddStep => steps[steps.indexOf(s) + 1] ?? 'review';
  const stepBefore = (s: AddStep): AddStep | null => steps[steps.indexOf(s) - 1] ?? null;

  async function goFrom(s: AddStep, to: AddStep = stepAfter(s)) {
    const fields: (keyof Values)[] = s === 'what' ? ['habitKey', 'ownTitle'] : s === 'time' ? ['slots', 'days'] : [];
    if (fields.length === 0 || (await form.trigger(fields))) setStep(to);
  }

  function pickForMe() {
    const chosen = values.habitKey === CUSTOM_HABIT_KEY ? '' : values.habitKey;
    const key = chosen || defaultHabitKey(available.map((h) => h.key));
    if (!key) return;
    choose(key);
    setStep('time');
  }

  function create() {
    if (!habit) return;
    const slots = values.slots;
    let plan = planFromHabit(habit, { distance: values.distance, slots, activeDaysPerWeek: values.days?.length ?? 7 }, today);
    if (values.days) plan = withWeekdays(plan, values.days);
    plan = setMinimum(plan, Math.min(chosenMinimum, plan.amount));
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
      const withPlan = upsertPlan(store, isEbbDay(store.plans, today) ? startEbb(plan, today) : plan);
      return values.free !== null && freeMinutes === undefined ? updateSettings(withPlan, { freeMinutesPerDay: values.free }) : withPlan;
    });
    // The optional line to oneself joins «رسائلي إلى نفسي», tied to this habit.
    if (!periodic && cleanSelfMessage(values.message) && !messagesFull) updateHeart((h) => addSelfMessage(h, { id: newUuid(), text: values.message, planId: plan.id }));
    if (firstHabit) setStep('finish');
    else {
      toast.success(tSetup('added', { title }));
      onDone();
    }
  }

  if (step === 'finish') return <FirstHabitFinish onDone={onDone} />;

  const back = (s: AddStep): StepAction | null => {
    const before = stepBefore(s);
    if (before) return { label: tSetup('back'), onClick: () => setStep(before) };
    return onCancel ? { label: tSetup('cancel'), onClick: onCancel } : null;
  };
  const suggested: StepAction = { label: tAdd('saveSuggested'), onClick: () => void goFrom(step as AddStep, 'review') };
  const frame = { steps, step: step as AddStep, labelOf: (s: AddStep) => tAdd(`steps.${s}`), label: tAdd('steps.label'), headingRef, nextLabel: tSetup('next'), back: back(step as AddStep) };

  if (step === 'what' || !habit) {
    return (
      <StepFrame
        {...frame}
        step="what"
        back={back('what')}
        title={t('what.title')}
        lead={t('what.hint')}
        example={t('what.example')}
        onNext={() => void goFrom('what')}
        secondary={available.length > 0 ? { label: tAdd('pickForMe'), onClick: pickForMe } : null}
      >
        {firstHabit ? <StoryLine moment="lateStart" /> : null}
        {available.length === 0 ? <p>{tSetup('allChosen')}</p> : null}
        <HabitChoices
          habits={available}
          value={values.habitKey}
          onChange={choose}
          error={form.formState.errors.habitKey?.message}
          renderOwn={(query) => (
            <OwnHabitFields
              checked={values.habitKey === CUSTOM_HABIT_KEY}
              query={query}
              name={values.ownTitle}
              unit={values.ownUnit}
              onChoose={chooseOwn}
              onName={(name) => set('ownTitle', name)}
              onUnit={(unit) => form.reset({ ...form.getValues(), ownUnit: unit, minimum: null })}
              error={form.formState.errors.ownTitle?.message}
            />
          )}
        />
      </StepFrame>
    );
  }

  if (step === 'time') {
    return (
      <StepFrame
        {...frame}
        eyebrow={title}
        title={suitableAnchors(habit).length > 0 ? tStrategy('items.anchor-prayer.ask', { habit: title }) : tAdd('timeTitle', { habit: title })}
        example={habit.window ? ((english ? habit.timeHintEn : habit.timeHintAr) ?? range(habit.window)) : t('when.example')}
        onNext={() => void goFrom('time')}
        secondary={suggested}
      >
        <StrategyLine idea={tStrategy('items.anchor-prayer.idea')} />
        <WindowLine window={habit.window} prayer={prayer} />
        <SlotChips
          legend={t('slots')}
          value={values.slots}
          onChange={(slots) => set('slots', slots)}
          anchors={suitableAnchors(habit)}
          prayer={prayer}
          defaultTime={habit.defaultSlots.find((s) => !isPrayerAnchor(s)) ?? DEFAULT_SLOT}
          error={form.formState.errors.slots?.message ?? null}
        />
        {values.days ? <DayChips value={values.days} onChange={(days) => set('days', days)} legend={tSetup('days')} /> : null}
      </StepFrame>
    );
  }

  if (step === 'amount') {
    return (
      <StepFrame {...frame} eyebrow={title} title={tSetup('distanceQuestion')} lead={tAdd('amountLead')} onNext={() => void goFrom('amount')} secondary={suggested}>
        <StrategyLine idea={tStrategy('items.start-tiny.idea')} />
        <AmountFields
          distance={values.distance}
          onDistance={(d) => form.reset({ ...form.getValues(), distance: d, minimum: null })}
          startLabel={words(startAmount)}
          amountLabel={words}
          startAmount={startAmount}
          minimum={chosenMinimum}
          onMinimum={(n) => set('minimum', n)}
        />
      </StepFrame>
    );
  }

  if (step === 'hardDay') {
    const skip = () => {
      set('ifThen', '');
      set('message', '');
      setStep('review');
    };
    return (
      <StepFrame {...frame} eyebrow={title} title={tAdd('hardDay.title')} lead={tAdd('hardDay.lead')} onNext={() => setStep('review')} secondary={{ label: t('skip'), onClick: skip }}>
        <HardDayFields ifThen={values.ifThen} onIfThen={(v) => set('ifThen', v)} message={values.message} onMessage={(v) => set('message', v)} messagesFull={messagesFull} />
      </StepFrame>
    );
  }

  const free = freeMinutes ?? values.free;
  const preview = planFromHabit(habit, { distance: values.distance, slots: values.slots, activeDaysPerWeek: values.days?.length ?? 7 }, today, 'preview');
  const withPreview = [...existing, isEbbDay(existing, today) ? startEbb(preview, today) : preview];
  const days = values.days === null ? tAdd('review.suggestedDays') : values.days.length === 7 ? tAdd('review.everyDay') : tAdd('review.daysCount', { count: values.days.length, n: formatDigits(values.days.length) });
  const message = periodic ? '' : values.message.trim();
  const rows: (ReviewRow<AddStep> | null)[] = [
    { label: tAdd('review.habit'), value: title, step: 'what' },
    { label: tAdd('review.times'), value: slotsText(values.slots), step: 'time' },
    { label: tAdd('review.days'), value: days, step: 'time' },
    { label: tAdd('review.amount'), value: words(startAmount), step: 'amount' },
    { label: tAdd('minimum'), value: words(chosenMinimum), step: 'amount' },
    !periodic && values.ifThen.trim() ? { label: t('loop.ifThen'), value: values.ifThen.trim(), step: 'hardDay' } : null,
    message ? { label: tAdd('message.title'), value: message, step: 'hardDay' } : null,
  ];
  return (
    <StepFrame {...frame} eyebrow={title} title={tAdd('review.title')} lead={tAdd('review.hint')} nextLabel={tAdd('save')} last onNext={create}>
      <ReviewRows rows={rows.filter((r): r is ReviewRow<AddStep> => r !== null)} onJump={setStep} />
      <LoadCheck
        free={free ?? null}
        asked={freeMinutes !== undefined}
        onFree={(m) => set('free', m)}
        load={dailyLoad(withPreview, today)}
        over={free !== null && free !== undefined && loadWarning(withPreview, free, today) === 'over'}
      />
    </StepFrame>
  );
}
