'use client';

import { useId, useState, useSyncExternalStore } from 'react';
import { BookOpen, DoorOpen, Sprout } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { chosenUnitMinutes, cleanCustomHabitTitle, CUSTOM_HABIT_KEY, customHabitTemplate, isOfferedHabit, isTimeless, isValidTime, upsertPlan, type CustomHabitUnit } from '@thekra/practice-core';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/shared/kit/button';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { formatDigits } from '@/lib/format/digits';
import { updateStore } from '@/lib/practice/local-store';
import { ONBOARDING_DONE_KEY } from '@/lib/practice/screen-stores';
import { planFromHabit } from '@/lib/practice/plans';
import { isPeriodicTemplate } from '@/lib/practice/limits';
import type { PracticeHabit } from '@/lib/types/practice';
import { cn } from '@/lib/utils';
import { useFocusOnChange } from '../../hooks/useFocusOnChange';
import { HabitChoices } from '../add/AddFields';
import { OwnHabitDialog } from '../add/OwnHabitDialog';
import { amountLabel } from '../amount-label';
import { StepBack } from '../steps/StepFrame';
import { TimeField } from '../TimeField';

/**
 * The three steps show once per account on this browser (sign-out and account deletion remove the mark); a member who
 * already has a habit never sees them, on any device.
 */
const listeners = new Set<() => void>();

function readDone(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingDone(): void {
  try {
    window.localStorage.setItem(ONBOARDING_DONE_KEY, '1');
  } catch {
    // Storage blocked: the steps may show again on the next visit; nothing else depends on it.
  }
  listeners.forEach((listener) => listener());
}

/** True once the start was finished or skipped on this device; false during the server render. */
export function useOnboardingDone(): boolean | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    readDone,
    () => null,
  );
}

type Goal = 'deed' | 'sin' | 'read';
type Step = 'goal' | 'habit' | 'time';

const DEFAULT_TIME = '10:00';

/**
 * The start after «إنشاء حساب» (round 5, F-26 a): three short steps, each skippable, the same on the app.
 * 1. «ماذا تريد الآن؟»: a good deed · leaving a sin (never named) · reading only.
 * 2. One habit at its smallest amount (every habit of the catalog: the written ones, then «سائر الطاعات», owner round 7),
 *    or «ابدأ تخفَّف».
 * 3. Its reminder time; the habit is saved here (with its first suggested time when this step is skipped), so «السابق»
 *    at the top of steps 2 and 3 never leaves a habit behind.
 * Then «ورد اليوم» with the habit in it. Shown once per account on this browser, and never to a member who already has a habit.
 */
export function Onboarding({ habits, today }: { habits: readonly PracticeHabit[]; today: string }) {
  const t = useTranslations('practice.start');
  const tSetup = useTranslations('practice.onboarding');
  const tSteps = useTranslations('practice.setup');
  const english = useLocale() === 'en';
  const [step, setStep] = useState<Step>('goal');
  const [goal, setGoal] = useState<Goal | null>(null);
  const [habitKey, setHabitKey] = useState<string | null>(null);
  const [ownTitle, setOwnTitle] = useState('');
  const [ownUnit, setOwnUnit] = useState<CustomHabitUnit>('times');
  const [time, setTime] = useState('');
  // The list's search, kept here so «إضافة أخرى» beside the title opens on it.
  const [query, setQuery] = useState('');
  const headingRef = useFocusOnChange<HTMLHeadingElement>(step);
  const timeId = useId();
  const offered = habits.filter((h) => !isPeriodicTemplate(h) && isOfferedHabit(h));
  // The member's own habit («إضافة أخرى», owner 2026-12-21) is chosen once it has a name.
  const chosen =
    habitKey === CUSTOM_HABIT_KEY
      ? cleanCustomHabitTitle(ownTitle) !== null
        ? customHabitTemplate(ownTitle, ownUnit)
        : undefined
      : offered.find((h) => h.key === habitKey);
  const index = step === 'goal' ? 1 : step === 'habit' ? 2 : 3;
  const back = step === 'goal' ? null : { label: tSteps('back'), onClick: () => setStep(step === 'time' ? 'habit' : 'goal') };
  const firstTime = (habit: PracticeHabit) => habit.defaultSlots.find(isValidTime) ?? DEFAULT_TIME;

  function finish(message?: string) {
    markOnboardingDone();
    if (message) toast.success(message);
  }

  /** Opens the time step for `habit`, or saves a catalog habit with no time right away (owner notes on #56, item 5). */
  function goOn(habit: PracticeHabit) {
    if (habit.key !== CUSTOM_HABIT_KEY && isTimeless(habit)) {
      saveHabit('', habit);
      return;
    }
    setTime(firstTime(habit));
    setStep('time');
  }

  function chooseHabit() {
    if (chosen) goOn(chosen);
  }

  /** A habit of the list offered by «إضافة أخرى» for the name typed there: chosen, and the time step opens. */
  function chooseListed(key: string) {
    const habit = offered.find((h) => h.key === key);
    if (!habit) return;
    setHabitKey(key);
    goOn(habit);
  }

  /** «إضافة أخرى»: the named habit is chosen and the time step opens. */
  function confirmOwn(title: string, unit: CustomHabitUnit) {
    setOwnTitle(title);
    setOwnUnit(unit);
    setHabitKey(CUSTOM_HABIT_KEY);
    setTime(firstTime(customHabitTemplate(title, unit)));
    setStep('time');
  }

  /** The smallest start («بعيد عنها») at one time a day (the chosen one, else the catalog's first); every day. */
  function saveHabit(at: string, habit = chosen) {
    if (!habit) return;
    const slot = isValidTime(at) ? at : firstTime(habit);
    const unitMinutes = chosenUnitMinutes(habit.unit, habit.unitSeconds, null, habit.start.far);
    updateStore((s) => upsertPlan(s, planFromHabit(habit, { distance: 'far', slots: [slot], activeDaysPerWeek: 7, unitMinutes }, today)));
    finish(t('ready'));
  }

  return (
    <section aria-labelledby="start-title" className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-5 md:p-7">
      {back ? (
        <div className="-mb-3 flex">
          <StepBack action={back} />
        </div>
      ) : null}
      {/* One way to skip, at the foot of each step (و34): a second «تخطَّ البداية» up here read the same. */}
      <p className="eyebrow">{tSetup('stepOf', { step: formatDigits(index) })}</p>

      {step === 'goal' ? (
        <>
          <h2 id="start-title" ref={headingRef} tabIndex={-1} className="text-2xl font-medium focus:outline-none">
            {t('goal.title')}
          </h2>
          <div role="radiogroup" aria-labelledby="start-title" className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ['deed', <Sprout key="i" />],
                ['sin', <DoorOpen key="i" />],
                ['read', <BookOpen key="i" />],
              ] as const
            ).map(([key, icon]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={goal === key}
                onClick={() => setGoal(key)}
                className={cn(
                  'flex min-h-24 flex-col items-start gap-2 rounded-xl border p-4 text-start transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  goal === key ? 'border-primary bg-secondary' : 'border-border hover:bg-muted',
                )}
              >
                <span aria-hidden className="text-primary-text [&_svg]:size-5">
                  {icon}
                </span>
                <span className="text-base font-medium">{t(`goal.${key}`)}</span>
              </button>
            ))}
          </div>
          <ActionPair layout="hug">
            <Button
              disabled={!goal}
              onClick={() => {
                if (goal === 'read') finish();
                else setStep('habit');
              }}
            >
              {tSetup('done')} <DirectionalArrow />
            </Button>
            <Button variant="outline" tone="neutral" onClick={() => setStep('habit')}>
              {tSetup('skip')}
            </Button>
          </ActionPair>
        </>
      ) : null}

      {step === 'habit' ? (
        <>
          {/* «إضافة أخرى» opposite the title, always in view (owner round 8, W6). */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id="start-title" ref={headingRef} tabIndex={-1} className="text-2xl font-medium focus:outline-none">
              {goal === 'sin' ? t('sin.title') : t('habit.title')}
            </h2>
            {goal === 'sin' ? null : (
              <OwnHabitDialog
                initialName={query.trim() || ownTitle}
                initialUnit={ownUnit}
                onConfirm={confirmOwn}
                habits={offered}
                isTaken={() => false}
                onChooseHabit={chooseListed}
              />
            )}
          </div>
          {goal === 'sin' ? (
            <>
              <p className="text-base leading-8 text-muted-foreground">{t('sin.lead')}</p>
              <ActionPair layout="hug">
                <Button asChild>
                  <Link href="/practice/leave-sin" onClick={() => finish()}>
                    {t('sin.start')} <DirectionalArrow />
                  </Link>
                </Button>
                <Button variant="outline" tone="neutral" onClick={() => setGoal('deed')}>
                  {t('sin.deedInstead')}
                </Button>
              </ActionPair>
            </>
          ) : (
            <>
              <HabitChoices
                habits={offered}
                value={habitKey ?? ''}
                onChange={setHabitKey}
                query={query}
                onQuery={setQuery}
                own={{ title: ownTitle, unit: ownUnit }}
                detail={(h) =>
                  // A deed's own habit always starts at once a day: the line would repeat on every card.
                  h.generic ? undefined : t('habit.amount', { amount: amountLabel(h.start.far, h.unit, english ? h.unitLabelEn : h.unitLabelAr, english, h.rakah) })
                }
              />
              {/* Pinned to the bottom while the long list scrolls: «أضف» is in view once a habit is picked (و2). */}
              <ActionPair layout="hug" className="sticky bottom-0 z-10 -mx-5 border-t border-border bg-card px-5 py-3 md:-mx-7 md:px-7">
                <Button disabled={!chosen} onClick={chooseHabit}>
                  {t('habit.add')} <DirectionalArrow />
                </Button>
                <Button variant="outline" tone="neutral" onClick={() => finish()}>
                  {tSetup('skip')}
                </Button>
              </ActionPair>
            </>
          )}
        </>
      ) : null}

      {step === 'time' && chosen ? (
        <>
          <h2 id="start-title" ref={headingRef} tabIndex={-1} className="text-2xl font-medium focus:outline-none">
            {t('time.title')}
          </h2>
          <p className="text-base leading-8 text-muted-foreground">{t('time.lead', { title: english ? chosen.titleEn : chosen.titleAr })}</p>
          <div className="flex flex-col gap-1">
            <label htmlFor={timeId} className="text-sm font-medium">
              {t('time.label')}
            </label>
            <TimeField id={timeId} label={t('time.label')} value={time} onChange={setTime} />
          </div>
          <ActionPair layout="hug">
            <Button onClick={() => saveHabit(time)}>{t('time.save')}</Button>
            <Button variant="outline" tone="neutral" onClick={() => saveHabit('')}>
              {tSetup('skip')}
            </Button>
          </ActionPair>
        </>
      ) : null}
    </section>
  );
}
