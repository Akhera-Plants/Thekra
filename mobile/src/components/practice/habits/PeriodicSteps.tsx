/**
 * The «عمل دوري» form (owner 2026-12-11: no question about which day): a short stepper in the language of «أضف»,
 * «العمل» (the name, filled for a suggestion) → «التذكير» («نذكّرك به» and «في أي وقت؟») → «احفظ العمل».
 * The interval maps to an `everyNDays` rule counted from the save day (reminder-interval.ts); editing keeps the saved
 * rule until the member picks another interval. «بلا تذكير» keeps a monthly rule and mutes the act's reminders; a
 * deed that comes when something happens starts there. A فريضة or a Hijri rule keeps its own rule (shown in words).
 * The system Back on «التذكير» returns to «العمل» with the name kept.
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LIMITS, type Plan, type Rule } from '@thekra/practice-core';
import { SlotsEditor, type SlotChoice } from '@/components/practice/editors';
import { StepFrame } from '@/components/practice/steps/StepFrame';
import { useStepBack } from '@/components/practice/steps/use-step-back';
import { today } from '@/lib/practice/practice-store';
import { defaultInterval, intervalOfRule, ruleToSave, type ReminderInterval } from '@/lib/practice/reminder-interval';
import { useDateNames } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles } from '@/theme';
import { ErrorText, Field, Notice, Text } from '@/ui';
import { ruleWords } from './PeriodicTab';
import { ReminderIntervalPicker } from './ReminderIntervalPicker';

const makeStyles = () => ({
  group: { gap: space.md },
});

type PeriodicStep = 'act' | 'reminder';
const STEPS: readonly PeriodicStep[] = ['act', 'reminder'];

/** What saving writes: the act, and whether its reminders are muted (undefined leaves the switch as it is). */
export interface ICustomActInput {
  title: string;
  rule: Rule;
  slots: SlotChoice[];
  mute?: boolean;
}

interface IPeriodicStepsProps {
  title: string;
  existing?: Plan;
  initialName: string;
  initialSlots: SlotChoice[];
  /** A rule the form keeps as is (a فريضة, a Hijri date): no interval chips. */
  fixedRule: Rule | null;
  onEvent: boolean;
  /** A monthly suggestion: the interval starts on «كل شهر». */
  monthly?: boolean;
  /** The act's reminders are muted now. */
  muted: boolean;
  full: boolean;
  /** Writes the act; an i18n error key, or null when saved. */
  onSave: (input: ICustomActInput) => string | null;
  onDone: () => void;
}

export function PeriodicSteps({ title, existing, initialName, initialSlots, fixedRule, onEvent, monthly, muted, full, onSave, onDone }: IPeriodicStepsProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const names = useDateNames();
  const [step, setStep] = useState<PeriodicStep>('act');
  const [name, setName] = useState(initialName);
  const [slots, setSlots] = useState<SlotChoice[]>(initialSlots);
  const [initial] = useState<ReminderInterval | null>(() => (existing ? intervalOfRule(existing.rule, muted) : defaultInterval(onEvent, monthly)));
  const [interval, setReminderInterval] = useState<ReminderInterval | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const leaving = useStepBack(step === 'reminder', () => setStep('act'));
  const labelOf = (s: PeriodicStep) => t(`homeLayout.interval.steps.${s}`);
  const ruleText = (rule: Rule) =>
    rule.kind === 'hijriYearly' ? `${rule.day} ${names.hijriMonth(rule.month)} · ${ruleWords(rule, t, locale, names.weekday)}` : ruleWords(rule, t, locale, names.weekday);
  const silent = !fixedRule && interval?.choice === 'none';

  function next() {
    if (!name.trim()) return setError(t('habitsHub.custom.nameError'));
    setError(null);
    setStep('reminder');
  }

  function save() {
    setError(null);
    const rule = fixedRule ?? ruleToSave({ interval, initial, saved: existing?.rule, today: today() });
    if (!rule) return setError(t('homeLayout.interval.otherError'));
    // «بلا تذكير» hides the times: the act keeps the ones it had (a slot is required, nothing rings while muted).
    const kept = silent && slots.length === 0 ? initialSlots : slots;
    if (kept.length === 0) return setError(t('practice.add.noSlots'));
    const mute = fixedRule ? undefined : silent;
    const problem = onSave({ title: name.trim(), rule, slots: kept, mute: mute === muted ? undefined : mute });
    if (problem) return setError(t(problem));
    leaving.current = true;
    onDone();
  }

  if (step === 'act') {
    return (
      <StepFrame steps={STEPS} step={step} labelOf={labelOf} title={title} lead={t('habitsHub.custom.lead')} nextLabel={t('practice.add.next')} onNext={next} nextDisabled={full}>
        {full ? <Notice>{t('habitsHub.periodic.full', { max: LIMITS.periodic })}</Notice> : null}
        <Field label={t('habitsHub.custom.name')} placeholder={t('habitsHub.custom.namePlaceholder')} value={name} onChangeText={setName} maxLength={200} />
        {error ? <ErrorText>{error}</ErrorText> : null}
      </StepFrame>
    );
  }
  return (
    <StepFrame steps={STEPS} step={step} labelOf={labelOf} eyebrow={name.trim()} title={t('homeLayout.interval.stepTitle')} nextLabel={t('habitsHub.custom.save')} onNext={save} nextDisabled={full}>
      {fixedRule ? (
        <View style={styles.group}>
          <Text variant="heading" accessibilityRole="header">
            {t('homeLayout.interval.title')}
          </Text>
          <Text variant="body">{ruleText(fixedRule)}</Text>
        </View>
      ) : (
        <ReminderIntervalPicker value={interval} onChange={setReminderInterval} onEvent={onEvent} savedRule={existing?.rule ? ruleText(existing.rule) : undefined} />
      )}
      {silent ? null : (
        <View style={styles.group}>
          <Text variant="heading" accessibilityRole="header">
            {t('homeLayout.interval.time')}
          </Text>
          <SlotsEditor slots={slots} onChange={setSlots} />
        </View>
      )}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </StepFrame>
  );
}
