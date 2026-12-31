/**
 * Adding a habit (owner round 6, C-02f c + C-01d + C-02c; reports/القضاء ونماذج الإضافة.md; the reference's step
 * indicator, our kit), one question a step (habits-view.ts `addSteps`): «العادة» («اختر لي» picks one) · «الوقت» (after
 * which prayer / a time, and the days; the prayer chosen fills the loop's «بعد ماذا»; «احفظ بالمقترح» goes to the
 * review) · «القدر» · «يوم صعب» (optional: «إذا منعك شيء» and the message) · «المراجعة» (each row opens its step; the
 * free minutes are saved only with the habit; the first habit's two switches نية اليوم، المحاسبة المسائية).
 * With 3 habits already, «أضف» opens the choice «أرشِف واحدة أو احذفها» (with the 3-day note) instead; a periodic
 * template past its 7 shows the periodic limit sheet. Saving toasts and returns to «الكل» (to «الأعمال الدورية» for a
 * periodic act). `?habit=` preselects a habit (a good deed's «اجعلها عادتي», a periodic act) and opens on step 2. The
 * system Back goes one step back inside the steps, so no input is lost. «إضافة أخرى» (owner 2026-12-21) asks a habit's
 * name and unit in a sheet, then runs the same steps on practice-core `customHabitTemplate`.
 * زر الرجوع (في الرأس وفي النظام) ينقل إلى الخطوة السابقة في كل خطوة، حتى «العادة» إن فُتحت الإضافة على الخطوة الثانية؛ ومن
 * الخطوة الأولى يخرج، ويسأل قبل ذلك إن كان المستخدم قد أدخل شيئًا (صاحب المشروع، 2026-12-20).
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
  hasOwnTime,
  isOfferedHabit,
  isTimeless,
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
import { heavyDayOn, methodDraft, planFromHabit, setupEstimate, startAmount, type Distance } from '@/lib/practice/plan-view';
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

  const [habitKey, setHabitKey] = useState<string | null>(params.habit ?? null);
  const [ownTitle, setOwnTitle] = useState('');
  const [ownUnit, setOwnUnit] = useState<CustomHabitUnit>('times');
  const [requestedStep, setStep] = useState<AddStep>(() => (params.habit ? (addSteps(false)[1] ?? 'what') : 'what'));
  const [distance, setDistance] = useState<Distance>('far');
  // null = the habit's own default times (computed from the habit on every render, so the first render is already valid).
  const [pickedSlots, setSlots] = useState<LocalTime[] | null>(null);
  const [weekdays, setWeekdays] = useState<number[] | null>(null);
  const [answers, setAnswers] = useState<LoopAnswers>({ after: '', ifBlocked: '' });
  const [minimum, setMinimumChoice] = useState<number | null>(null);
  // «وقتها المتوقع» as typed; null while the catalog's estimate is left as offered.
  const [minutes, setMinutes] = useState<string | null>(null);
  // «منهجية الزلّات»: «عددك الآن» and «هدفك» as typed or chosen; null while left as offered.
  const [current, setCurrent] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [firstHabit] = useState(() => usePracticeStore.getState().store.plans.length === 0);
  const [intention, setIntention] = useState(heart.prefs.intention);
  const [evening, setEvening] = useState(heart.prefs.eveningReview);
  // The review's «كم دقيقة حرة لديك في اليوم؟»: saved only with the habit.
  const [pendingFree, setPendingFree] = useState<number | null>(null);
  // أدخل المستخدم شيئًا بنفسه: يُسأل قبل الخروج من الخطوة الأولى.
  const [touched, setTouched] = useState(false);

  const habit = useMemo<CatalogHabit | undefined>(
    () => (habitKey === CUSTOM_HABIT_KEY ? customHabitTemplate(ownTitle, ownUnit) : catalog.data?.habits.find((h) => h.key === habitKey)),
    [catalog.data, habitKey, ownTitle, ownUnit],
  );
  const planLimits = useLimits();
  const preselected = catalog.data?.habits.find((h) => h.key === params.habit);
  const periodic = (habit ?? preselected)?.kind === 'periodic';
  const limitKind = preselected?.kind === 'periodic' ? 'periodic' : preselected?.slips ? 'sin' : 'sapling';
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
      setMinutes(null);
      setCurrent(null);
      setTarget(null);
    }
  }, [habit, initialized]);

  // «منهجية الزلّات»: a daily act of worship that can be more than once asks «عددك الآن» and «هدفك» instead of far / near;
  // a habit of leaving a sin asks its count and near target (one a day: it is the amount of its plan).
  const method = methodDraft(habit, current, target);
  const habitAmount = habit?.slips ? 1 : method.worship && target !== null ? Number(target) : habit ? startAmount(habit, distance, startSuggestion) : 1;
  // «القدر» asks the distance, a lower amount or the time; with none of them it is skipped (owner round 8, W4).
  const amountAsks =
    !habit || habit.start.far !== habit.start.near || LADDER.some((v) => v < habitAmount) || hasOwnTime(habit) || method.worship || habit.slips !== undefined;
  const timeless = habit !== undefined && !periodic && habit.key !== CUSTOM_HABIT_KEY && isTimeless(habit);
  const steps = addSteps(periodic, amountAsks, timeless);
  // A step the chosen habit does not have (its «الوقت» once a timeless habit is chosen) gives way to the one after «العادة».
  const step = steps.includes(requestedStep) ? requestedStep : (steps[1] ?? 'review');
  const index = steps.indexOf(step);
  // A habit of not wronging people has no «القدر»: that step says what is due to the one who was wronged.
  const isRight = habit?.slips?.category === 'haqq_ibad';
  const labelOf = useCallback((s: AddStep) => t(isRight && s === 'amount' ? 'habitsHub.peopleRights.step' : `habitsHub.add.steps.${s}`), [t, isRight]);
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
  const limitHit = Boolean(catalog.data) && plans.length > 0 && !freed && !planLimits.canAdd(limitKind);
  const handleBack = (leave: () => void) => {
    const before = steps[index - 1];
    if (before) {
      setStep(before);
      return;
    }
    if (!touched) {
      leave();
      return;
    }
    void confirm({ title: t('habitsHub.add.leave.title'), message: t('habitsHub.add.leave.body'), confirmLabel: t('habitsHub.add.leave.confirm'), cancelLabel: t('habitsHub.add.leave.stay') }).then((ok) => {
      if (ok) leave();
    });
  };
  // يعمل ما دامت الخطوات ظاهرة؛ أما لوح الحدّ وشاشتا التحميل والخطأ فيخرج منها الرجوع كعادته.
  const leaving = useStepBack(Boolean(catalog.data) && !limitHit && leaveTo === null, handleBack);
  const limitReached = limitHit && !leaving.current;

  if (limitReached) {
    return (
      <>
        <ChooseSkeleton steps={steps} labelOf={labelOf} />
        {limitKind === 'sapling' ? (
          <HabitAddChoiceSheet visible today={today()} onClose={() => router.back()} onFreed={() => setFreed(true)} />
        ) : (
          <LimitSheet kind={limitKind} visible limits={planLimits} onClose={() => router.back()} onFreed={() => setFreed(true)} />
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
  // A habit of leaving a sin is offered only while the sins limit has room (practice-core `limits`.sin).
  const offered = catalog.data.habits.filter(
    (h) => !h.people && isOfferedHabit(h) && (h.kind !== 'periodic' || h.key === params.habit) && (!h.slips || h.key === params.habit || planLimits.canAdd('sin')),
  );
  const next = () => setStep(steps[index + 1] ?? 'review');

  function chooseHabit(key: string) {
    setTouched(true);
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
    const amount = habitAmount;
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
    if (method.problem) {
      setError(t(`habitsHub.add.method.${method.problem}`));
      setStep('amount');
      return;
    }
    const estimate = setupEstimate(habit, amount, minutes);
    if (estimate.problem) {
      setError(t(estimate.problem === 'tooMuch' ? 'habitsHub.add.estimateTooMuch' : 'habitsHub.add.estimateRequired'));
      setStep('amount');
      return;
    }
    const d = today();
    const id = newPracticeId();
    let plan = planFromHabit({ id, habit, amount, slots, activeDaysPerWeek: activeDaysFrom(weekdays, 7), rule, today: d, locale, unitMinutes: estimate.unitMinutes, ...method.counts });
    const loopAnswers = { after: cueFromSlots(slots, locale), ifBlocked: answers.ifBlocked };
    const loop = loopFromAnswers(loopAnswers, pick(habit, 'title', locale), newPracticeId(), nowIso());
    if (loop) plan = { ...plan, loops: [loop] };
    if (minimum !== null && minimum <= amount && !habit.slips) {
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
    if (heavyDayOn(store.plans, d) && !habit.slips) plan = startEbb(plan, d);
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
            setMinutes(null);
            chooseHabit(CUSTOM_HABIT_KEY);
            setStep('time');
          },
          onChooseHabit: (key) => {
            chooseHabit(key);
            setStep('time');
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
          setTouched(true);
          setHabitKey(key);
          setSlots(null);
          // «الوقت», or the step after «العادة» for a timeless habit (see `step`).
          setStep('time');
        }}
      />
    );
  }

  const amount = habitAmount;
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      setTouched(true);
      set(value);
    };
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
      draft={{ distance, slots, weekdays, answers, minimum, message, intention, evening, free: free ?? pendingFree, freeAsked: free !== null, minutes, current, target }}
      method={method}
      showFirstHabitSwitches={firstHabit && !periodic}
      messagesFull={selfMessageError(heart, 'x') === 'full'}
      error={error}
      on={{
        distance: edit((d: Distance) => {
          setDistance(d);
          setMinutes(null);
        }),
        slots: edit(setSlots),
        weekdays: edit(setWeekdays),
        answers: edit(setAnswers),
        minimum: edit(setMinimumChoice),
        message: edit(setMessage),
        intention: edit(setIntention),
        evening: edit(setEvening),
        free: edit(setPendingFree),
        minutes: edit(setMinutes),
        current: edit(setCurrent),
        target: edit((value: string) => {
          setTarget(value);
          setMinimumChoice(null);
          setMinutes(null);
        }),
      }}
      onStep={setStep}
      onNext={next}
      onSave={create}
    />
  );
}
