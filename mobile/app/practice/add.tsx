/**
 * Adding a habit (owner round 6, C-02f c + C-01d + C-02c; reports/القضاء ونماذج الإضافة.md; the reference's step
 * indicator, our kit), one question a step (habits-view.ts `addSteps`): «العادة» («اختر لي» picks one) · «الوقت» (after
 * which prayer / a time, and the days; the prayer chosen fills the loop's «بعد ماذا»; «احفظ بالمقترح» goes to the
 * review) · «القدر» · «يوم صعب» (optional: «إذا منعك شيء» and the message) · «المراجعة» (each row opens its step; the
 * free minutes are saved only with the habit; the first habit's two switches نية اليوم، المحاسبة المسائية).
 * With 3 habits already, «أضف» opens the choice «أرشِف واحدة أو احذفها» (with the 3-day note) instead; a periodic
 * template past its 7 shows the periodic limit sheet. Saving toasts and returns to «الكل» (to «الأعمال الدورية» for a
 * periodic act). `?habit=` preselects a habit (a good deed's «اجعلها عادتي», a periodic act) and opens on step 2. The
 * system Back goes one step back inside the steps, so no input is lost. «إضافة أخرى» under the list (owner 2026-12-21)
 * asks a habit's name and unit in a sheet, then runs the same steps on practice-core `customHabitTemplate`.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { usePreventRemoveContext, useRoute } from 'expo-router/react-navigation';
import { useTranslation } from 'react-i18next';
import { BellOff } from 'lucide-react-native';
import {
  addSelfMessage,
  CUSTOM_HABIT_KEY,
  customHabitTemplate,
  defaultHabitKey,
  LADDER,
  nowIso,
  selfMessageError,
  setHeartPrefs,
  setMinimum,
  startEbb,
  startSuggestion,
  updateSettings,
  upsertPlan,
  validatePlan,
  type CustomHabitUnit,
  type LocalTime,
} from '@thekra/practice-core';
import { LimitSheet } from '@/components/practice/LimitSheet';
import { ChooseSkeleton, ChooseStep } from '@/components/practice/add/ChooseStep';
import { AddStepBody } from '@/components/practice/add/AddStepBody';
import { HabitAddChoiceSheet } from '@/components/practice/habits/HabitActions';
import { useStepBack } from '@/components/practice/steps/use-step-back';
import { usePracticeCatalog } from '@/lib/api/practice';
import { pick, type CatalogHabit } from '@/lib/practice/catalog-types';
import { startingSlots } from '@/lib/practice/deed-window';
import { ruleToWeekdays, sortSlots, weekdaysToRule } from '@/lib/practice/format';
import { activeDaysFrom, addSteps, cueFromSlots, loopFromAnswers, type AddStep, type LoopAnswers } from '@/lib/practice/habits-view';
import { ensurePermission } from '@/lib/practice/notifications';
import { heavyDayOn, planFromHabit, startAmount, type Distance } from '@/lib/practice/plan-view';
import { currentPrayerDay } from '@/lib/practice/prayer';
import { shouldAskOnFirstHabit } from '@/lib/practice/prefs';
import { newPracticeId, today, usePracticeStore } from '@/lib/practice/practice-store';
import { useLimits } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { ErrorState, Screen, confirm, toast } from '@/ui';

function defaultSlotsFor(habit: CatalogHabit): LocalTime[] {
  return sortSlots(startingSlots(habit.defaultSlots, habit.window, currentPrayerDay(today())));
}

export default function AddHabitScreen() {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const params = useLocalSearchParams<{ habit?: string }>();
  const catalog = usePracticeCatalog(locale);
  const plans = usePracticeStore((s) => s.store.plans);
  const free = usePracticeStore((s) => s.store.settings.freeMinutesPerDay ?? null);
  const heart = usePracticeStore((s) => s.heart);
  const setHeart = usePracticeStore((s) => s.setHeart);
  const setStore = usePracticeStore((s) => s.setStore);
  const setPrefs = usePracticeStore((s) => s.setPrefs);

  const [entryStep] = useState<AddStep>(() => (params.habit ? (addSteps(false)[1] ?? 'what') : 'what'));
  const [habitKey, setHabitKey] = useState<string | null>(params.habit ?? null);
  const [ownTitle, setOwnTitle] = useState('');
  const [ownUnit, setOwnUnit] = useState<CustomHabitUnit>('times');
  const [step, setStep] = useState<AddStep>(entryStep);
  const [distance, setDistance] = useState<Distance>('far');
  // null = the habit's own default times (computed from the habit on every render, so the first render is already valid).
  const [pickedSlots, setSlots] = useState<LocalTime[] | null>(null);
  const [weekdays, setWeekdays] = useState<number[] | null>(null);
  const [answers, setAnswers] = useState<LoopAnswers>({ after: '', ifBlocked: '' });
  const [minimum, setMinimumChoice] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [firstHabit] = useState(() => usePracticeStore.getState().store.plans.length === 0);
  const [intention, setIntention] = useState(heart.prefs.intention);
  const [evening, setEvening] = useState(heart.prefs.eveningReview);
  // The review's «كم دقيقة حرة لديك في اليوم؟»: saved only with the habit.
  const [pendingFree, setPendingFree] = useState<number | null>(null);

  const habit = useMemo<CatalogHabit | undefined>(
    () => (habitKey === CUSTOM_HABIT_KEY ? customHabitTemplate(ownTitle, ownUnit) : catalog.data?.habits.find((h) => h.key === habitKey)),
    [catalog.data, habitKey, ownTitle, ownUnit],
  );
  const planLimits = useLimits();
  const preselected = catalog.data?.habits.find((h) => h.key === params.habit);
  const periodic = (habit ?? preselected)?.kind === 'periodic';
  const limitKind = preselected?.kind === 'periodic' ? 'periodic' : 'sapling';
  const [freed, setFreed] = useState(false);
  const peopleCircle = preselected?.people;
  useEffect(() => {
    if (peopleCircle) router.replace({ pathname: '/practice/kinship', params: { circle: peopleCircle } });
  }, [peopleCircle]);

  const slots = useMemo(() => pickedSlots ?? (habit ? defaultSlotsFor(habit) : []), [pickedSlots, habit]);
  const [initialized, setInitialized] = useState<string | null>(null);
  useEffect(() => {
    if (habit && initialized !== habit.key) {
      setInitialized(habit.key);
      setWeekdays(ruleToWeekdays(habit.defaultRule));
      setMinimumChoice(null);
    }
  }, [habit, initialized]);

  const steps = addSteps(periodic);
  const index = steps.indexOf(step);
  const canStepBack = index > steps.indexOf(entryStep);
  const labelOf = useCallback((s: AddStep) => t(`habitsHub.add.steps.${s}`), [t]);
  // Set once the habit is saved: the back-step guard is lifted first, and the screen leaves only after the stacks have
  // seen it lifted. Lifting it changes the native header of this screen and, an effect later, of the practice stack in
  // the root stack; in the same frame as the removal, Android react-native-screens threw («ScreenStackFragment added
  // into a non-stack container») and the app ended on «احفظ العادة». Hence: wait for this stack, then one task more
  // for the root one. A navigation dispatched while the guard is on would be held by it.
  const [leaveTo, setLeaveTo] = useState<'/habits?tab=today' | '/habits?tab=periodic' | null>(null);
  const routeKey = useRoute().key;
  const isBackGuardOn = usePreventRemoveContext().preventedRoutes[routeKey]?.preventRemove === true;
  useEffect(() => {
    if (!leaveTo || isBackGuardOn) return;
    const timer = setTimeout(() => router.replace(leaveTo), 0);
    return () => clearTimeout(timer);
  }, [leaveTo, isBackGuardOn]);
  const leaving = useStepBack(canStepBack && leaveTo === null, () => setStep(steps[index - 1] ?? 'what'));
  const limitReached = Boolean(catalog.data) && plans.length > 0 && !leaving.current && !freed && !planLimits.canAdd(limitKind);

  if (limitReached) {
    return (
      <>
        <ChooseSkeleton steps={steps} labelOf={labelOf} />
        {limitKind === 'sapling' ? (
          <HabitAddChoiceSheet visible today={today()} onClose={() => router.back()} onFreed={() => setFreed(true)} />
        ) : (
          <LimitSheet kind="periodic" visible limits={planLimits} onClose={() => router.back()} onFreed={() => setFreed(true)} />
        )}
      </>
    );
  }
  if (catalog.isLoading) return <ChooseSkeleton steps={steps} labelOf={labelOf} />;
  if (catalog.isError || !catalog.data) {
    return (
      <Screen edges={['bottom']} keyboard>
        <ErrorState message={t('practice.catalogError')} onRetry={() => void catalog.refetch()} />
      </Screen>
    );
  }

  const planByHabit = new Map(plans.map((p) => [p.habitKey ?? p.id, p.id]));
  const offered = catalog.data.habits.filter((h) => !h.people && (h.kind !== 'periodic' || h.key === params.habit));
  const next = () => setStep(steps[index + 1] ?? 'review');

  function chooseHabit(key: string) {
    setHabitKey(key);
    setSlots(null);
    setError(null);
  }

  // «احفظ العادة» never takes the app down: any failure while saving leaves the screen open with a message.
  function create() {
    try {
      saveHabit();
    } catch {
      // Saved before a later step failed (the message, the switches): leave as after a normal save, so a second
      // tap cannot add the habit twice.
      const saved = habit !== undefined && !planByHabit.has(habit.key) && usePracticeStore.getState().store.plans.some((p) => p.habitKey === habit.key);
      if (saved) {
        setLeaveTo(periodic ? '/habits?tab=periodic' : '/habits?tab=today');
        return;
      }
      leaving.current = false;
      setError(t('practice.add.saveFailed'));
    }
  }

  function saveHabit() {
    if (!habit) return;
    setError(null);
    const amount = startAmount(habit, distance, startSuggestion);
    if (slots.length === 0) {
      setError(t('practice.add.noSlots'));
      setStep('time');
      return;
    }
    const rule = weekdays ? weekdaysToRule(weekdays) : habit.defaultRule;
    if (!rule) {
      setError(t('practice.add.noReminderDays'));
      setStep('time');
      return;
    }
    const d = today();
    const id = newPracticeId();
    let plan = planFromHabit({ id, habit, amount, slots, activeDaysPerWeek: activeDaysFrom(weekdays, 3), rule, today: d, locale });
    const loopAnswers = { after: cueFromSlots(slots, locale), ifBlocked: answers.ifBlocked };
    const loop = loopFromAnswers(loopAnswers, pick(habit, 'title', locale), newPracticeId(), nowIso());
    if (loop) plan = { ...plan, loops: [loop] };
    if (minimum !== null && minimum <= amount) {
      try {
        plan = setMinimum(plan, minimum);
      } catch {
        // an invalid floor is skipped: the plan keeps the default
      }
    }
    if (validatePlan(plan) !== null) {
      setError(t('practice.add.invalidPlan'));
      return;
    }
    const { store, prefs } = usePracticeStore.getState();
    if (heavyDayOn(store.plans, d)) plan = startEbb(plan, d);
    const askPermission = shouldAskOnFirstHabit(store.plans.length, prefs);
    leaving.current = true;
    setStore((s) => upsertPlan(s, plan));
    // setStore drops an edit the store rejects without throwing: no «أُضيفت» toast for a habit that was not saved.
    if (!usePracticeStore.getState().store.plans.some((p) => p.id === id)) throw new Error('The plan was not saved');
    if (pendingFree !== null) setStore((s) => updateSettings(s, { freeMinutesPerDay: pendingFree }));
    if (!periodic && message.trim() && !selfMessageError(heart, message)) {
      setHeart((h) => addSelfMessage(h, { id: newPracticeId(), text: message, planId: id }));
    }
    if (firstHabit) setHeart((h) => setHeartPrefs(h, { intention, eveningReview: evening, cardsSeen: true }));
    toast(t('practice.add.addedToast', { habit: pick(habit, 'title', locale) }));
    if (askPermission) void askForReminders();
    setLeaveTo(periodic ? '/habits?tab=periodic' : '/habits?tab=today');
  }

  async function askForReminders() {
    if (await ensurePermission(t('practice.notify.channelName'))) return;
    setPrefs((p) => ({ ...p, habitReminders: false }));
    void confirm({ title: t('practice.permissionDeniedTitle'), message: t('practice.permissionDenied'), confirmLabel: t('common.ok'), cancelLabel: null, icon: BellOff });
  }

  if (step === 'what' || !habit) {
    return (
      <ChooseStep
        steps={steps}
        step="what"
        labelOf={labelOf}
        habits={offered}
        locale={locale}
        selectedKey={habit && (habitKey === CUSTOM_HABIT_KEY || !planByHabit.has(habit.key)) ? habit.key : null}
        planByHabit={planByHabit}
        showStory={firstHabit}
        error={error}
        pickForMeLabel={t('habitsHub.add.pickForMe')}
        own={{
          title: ownTitle,
          unit: ownUnit,
          onConfirm: (title, unit) => {
            setOwnTitle(title);
            setOwnUnit(unit);
            setMinimumChoice(null);
            chooseHabit(CUSTOM_HABIT_KEY);
            setStep(steps[1] ?? 'review');
          },
        }}
        onSelect={chooseHabit}
        onNext={() => {
          if (!habitKey) setError(t('practice.add.chooseHabit'));
          else setStep(steps[1] ?? 'review');
        }}
        onPickForMe={() => {
          const chosen = habitKey === CUSTOM_HABIT_KEY ? null : habitKey;
          const key = chosen ?? defaultHabitKey(offered.filter((h) => !planByHabit.has(h.key)).map((h) => h.key));
          if (!key) return;
          setHabitKey(key);
          setSlots(null);
          setStep(steps[1] ?? 'review');
        }}
      />
    );
  }

  const amount = startAmount(habit, distance, startSuggestion);
  return (
    <AddStepBody
      steps={steps}
      step={step}
      labelOf={labelOf}
      habit={habit}
      locale={locale}
      plans={plans}
      amount={amount}
      floors={LADDER.filter((v) => v < amount)}
      draft={{ distance, slots, weekdays, answers, minimum, message, intention, evening, free: free ?? pendingFree }}
      showFirstHabitSwitches={firstHabit && !periodic}
      messagesFull={selfMessageError(heart, 'x') === 'full'}
      error={error}
      on={{
        distance: setDistance,
        slots: setSlots,
        weekdays: setWeekdays,
        answers: setAnswers,
        minimum: setMinimumChoice,
        message: setMessage,
        intention: setIntention,
        evening: setEvening,
        free: setPendingFree,
      }}
      onStep={setStep}
      onNext={next}
      onSave={create}
    />
  );
}
