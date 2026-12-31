/**
 * The first steps after sign-up (owner round 5, F-26 a): three short, skippable screens, shown once
 * (src/lib/practice/onboarding.ts):
 * 1. «ماذا تريد الآن؟»: a good deed, leaving a sin (nothing is named here), or only reading;
 * 2. a good deed: pick ONE habit, started at its smallest amount;
 * 3. the reminder time (the habit's, or «تخفَّف»'s), and the «الفرائض» switch (F-05 a).
 * Then «عاداتي › ورد اليوم» with the habit, «تخفَّف» to choose the program in its locked screen, or the home page.
 * Each screen has «التالي» beside «تخطَّ» (A-06): skipping keeps the defaults (no habit, the habit's own time).
 * Step 2 ends with «عادة ليست في القائمة» (owner 2026-12-19), as on the web: chosen once it has a name.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  chosenUnitMinutes,
  cleanCustomHabitTitle,
  CUSTOM_HABIT_KEY,
  customHabitTemplate,
  fardEnabled,
  isOfferedHabit,
  isTimeless,
  setFardTracking,
  startSuggestion,
  upsertPlan,
  validatePlan,
  type CustomHabitUnit,
  type LocalTime,
} from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { pick, type CatalogHabit } from '@/lib/practice/catalog-types';
import { ruleToWeekdays } from '@/lib/practice/format';
import { activeDaysFrom } from '@/lib/practice/habits-view';
import { markOnboardingSeen } from '@/lib/practice/onboarding-flag';
import { onboardingLanding, onboardingNext, type OnboardingGoal, type OnboardingStep } from '@/lib/practice/onboarding';
import { planFromHabit, startAmount } from '@/lib/practice/plan-view';
import { newPracticeId, today, usePracticeStore } from '@/lib/practice/practice-store';
import { formatAmount } from '@/lib/practice/reminders';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { HabitPicker, OwnHabitAdd, type IOwnHabitChoice } from '@/components/practice/add/AddFields';
import { TimeField } from '@/components/practice/editors';
import { GUTTER, radius, space, useStyles, type Theme } from '@/theme';
import { ButtonPair, CheckRow, PageHeader, Screen, Skeleton, SwitchRow, Text, toast } from '@/ui';

const DEFAULT_TIME: LocalTime = '10:00';

const makeStyles = (t: Theme) => ({
  frame: { paddingHorizontal: 0, paddingTop: 0 },
  scroll: { flex: 1 },
  body: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space['2xl'], gap: space.xl },
  group: { gap: space.md },
  progress: { flexDirection: 'row' as const, gap: 8 },
  dot: { width: 10, height: 10, borderRadius: radius.full, backgroundColor: t.colors.border },
  dotOn: { backgroundColor: t.colors.primary },
  footer: {
    paddingHorizontal: GUTTER,
    paddingVertical: space.md,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
    backgroundColor: t.colors.background,
  },
});

const STEPS: OnboardingStep[] = ['goal', 'pick', 'time'];

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const styles = useStyles(makeStyles);
  const catalog = usePracticeCatalog(locale);
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  const sinTime = usePracticeStore((s) => s.prefs.sinReminderTime);
  const [step, setStep] = useState<OnboardingStep>('goal');
  const [goal, setGoal] = useState<OnboardingGoal | null>(null);
  const [habitKey, setHabitKey] = useState<string | null>(null);
  const [ownTitle, setOwnTitle] = useState('');
  const [ownUnit, setOwnUnit] = useState<CustomHabitUnit>('times');
  const [time, setTime] = useState<LocalTime>(DEFAULT_TIME);
  // The list's search, kept here so «إضافة أخرى» beside the title opens on it.
  const [query, setQuery] = useState('');
  const habits = useMemo(() => (catalog.data?.habits ?? []).filter((h) => !h.people && h.kind !== 'periodic' && isOfferedHabit(h)), [catalog.data]);
  const habit = useMemo<CatalogHabit | undefined>(() => {
    if (habitKey !== CUSTOM_HABIT_KEY) return habits.find((h) => h.key === habitKey);
    return cleanCustomHabitTitle(ownTitle) === null ? undefined : customHabitTemplate(ownTitle, ownUnit);
  }, [habits, habitKey, ownTitle, ownUnit]);

  // The time step opens on the habit's own first fixed time, or «تخفَّف»'s.
  useEffect(() => {
    if (step !== 'time') return;
    if (goal === 'sin') setTime(sinTime);
    else if (habit) setTime(habit.defaultSlots.find((s) => /^\d\d:\d\d$/.test(s)) ?? DEFAULT_TIME);
  }, [step, goal, habit, sinTime]);

  function finish(created: boolean) {
    void markOnboardingSeen();
    router.replace(onboardingLanding(goal, created));
  }

  /** A catalog habit with no time at all is created on choosing it, without the time step (owner notes on #56, item 5). */
  const createsAtOnce = (h: CatalogHabit | undefined): h is CatalogHabit => h !== undefined && h.key !== CUSTOM_HABIT_KEY && isTimeless(h);

  function complete(chosen = habit) {
    if (goal === 'deed' && chosen) {
      const rule = chosen.defaultRule;
      const amount = startAmount(chosen, 'far', startSuggestion);
      const plan = planFromHabit({
        id: newPracticeId(),
        habit: chosen,
        amount,
        slots: [createsAtOnce(chosen) ? (chosen.defaultSlots.find((s) => /^\d\d:\d\d$/.test(s)) ?? DEFAULT_TIME) : time],
        activeDaysPerWeek: activeDaysFrom(ruleToWeekdays(rule), 7),
        rule,
        today: today(),
        locale,
        unitMinutes: chosenUnitMinutes(chosen.unit, chosen.unitSeconds, null, amount),
      });
      if (validatePlan(plan) === null) {
        setStore((s) => upsertPlan(s, plan));
        toast(t('practice.add.addedToast', { habit: pick(chosen, 'title', locale) }));
        finish(true);
        return;
      }
    }
    if (goal === 'sin') setPrefs((p) => ({ ...p, sinReminders: true, sinReminderTime: time }));
    finish(false);
  }

  function next() {
    if (step === 'pick' && goal === 'deed' && createsAtOnce(habit)) {
      complete();
      return;
    }
    const after = onboardingNext(step, goal);
    if (after === 'done') complete();
    else setStep(after);
  }

  const own: IOwnHabitChoice = {
    title: ownTitle,
    unit: ownUnit,
    onConfirm: (title, unit) => {
      setOwnTitle(title);
      setOwnUnit(unit);
      setHabitKey(CUSTOM_HABIT_KEY);
      setStep('time');
    },
    onChooseHabit: (key) => {
      setHabitKey(key);
      const listed = habits.find((h) => h.key === key);
      if (createsAtOnce(listed)) complete(listed);
      else setStep('time');
    },
  };

  const index = goal === 'sin' && step === 'time' ? 1 : STEPS.indexOf(step);
  const total = goal === 'sin' ? 2 : goal === 'read' ? 1 : 3;
  const canNext = step === 'goal' ? goal !== null : step === 'pick' ? habit !== undefined : true;
  const unitFallback = { minutes: t('practice.units.minutes'), count: t('practice.units.count'), times: t('practice.units.times') };

  return (
    <Screen edges={['bottom']} scroll={false} contentStyle={styles.frame}>
      <Stack.Screen options={{ title: t('onboarding.title') }} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: total, now: index + 1 }}>
          {Array.from({ length: total }, (_, i) => (
            <View key={i} style={[styles.dot, i <= index && styles.dotOn]} />
          ))}
        </View>

        {step === 'goal' ? (
          <>
            <PageHeader title={t('onboarding.goal.title')} lead={t('onboarding.goal.lead')} />
            <View style={styles.group} accessibilityRole="radiogroup">
              {(['deed', 'sin', 'read'] as const).map((key) => (
                <CheckRow key={key} radio title={t(`onboarding.goal.${key}`)} hint={t(`onboarding.goal.${key}Hint`)} checked={goal === key} onPress={() => setGoal(key)} />
              ))}
            </View>
          </>
        ) : null}

        {step === 'pick' ? (
          <>
            {/* «إضافة أخرى» opposite the title, always in view (owner round 8, W6). */}
            <PageHeader
              title={t('onboarding.pick.title')}
              action={<OwnHabitAdd initialName={query.trim() || ownTitle} choice={own} habits={habits} locale={locale} isTaken={() => false} />}
            />
            {catalog.isLoading ? (
              <Skeleton height={220} />
            ) : (
              <HabitPicker
                habits={habits}
                locale={locale}
                selectedKey={habitKey}
                onSelect={setHabitKey}
                hintOf={(h) => t('onboarding.pick.start', { amount: formatAmount(startAmount(h, 'far', startSuggestion), h.unit, h, locale, unitFallback) })}
                own={own}
                query={query}
                onQuery={setQuery}
              />
            )}
          </>
        ) : null}

        {step === 'time' ? (
          <>
            <PageHeader title={t('onboarding.time.title')} lead={t(goal === 'sin' ? 'onboarding.time.leadSin' : 'onboarding.time.lead')} />
            <TimeField label={t('onboarding.time.label')} value={time} onChange={setTime} />
            <SwitchRow
              label={t('habitsTab.add.fard')}
              hint={t('habitsTab.add.fardHint')}
              value={fardEnabled(store)}
              onValueChange={(on) => setStore((s) => setFardTracking(s, on))}
            />
          </>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        <ButtonPair
          size="lg"
          primary={{ label: goal !== null && onboardingNext(step, goal) === 'done' ? t('onboarding.start') : t('practice.add.next'), onPress: next, disabled: !canNext, arrow: true }}
          secondary={{ label: t('practice.onboarding.skip'), onPress: step === 'goal' ? () => finish(false) : next }}
        />
      </View>
    </Screen>
  );
}
