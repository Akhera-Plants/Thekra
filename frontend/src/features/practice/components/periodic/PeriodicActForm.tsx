'use client';

import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  createCustomPeriodic,
  orderedSlots,
  slotChoices,
  updatePlan,
  upsertPlan,
  validatePlan,
  type Plan,
  type Rule,
} from '@thekra/practice-core';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { formatDigits } from '@/lib/format/digits';
import { newUuid } from '@/lib/practice/ids';
import { notificationPrefsOf, updatePrefs, updateStore } from '@/lib/practice/local-store';
import { suggestionChoice, suggestionOf, type SuggestionKey } from '@/lib/practice/periodic-suggestions';
import {
  defaultInterval,
  fixedRuleOf,
  INTERVAL_UNITS,
  intervalDays,
  intervalOf,
  intervalOfRule,
  isSilentAct,
  REMINDER_CHOICES,
  ruleToSave,
  withActMuted,
  type ReminderInterval,
} from '@/lib/practice/reminder-interval';
import { suitableAnchors } from '@/lib/practice/windows';
import { jumuaPlanOf } from '@/lib/practice/wird';
import { usePrayerTimesToday } from '@/lib/practice/screen-stores';
import { resendPushPrefs } from '@/lib/push/web-push';
import { z } from '@/lib/zod';
import type { WirdContext } from '../../hooks/useWirdContext';
import { useFocusOnChange } from '../../hooks/useFocusOnChange';
import { SlotChips } from '../SlotPicker';
import { StepFrame } from '../steps/StepFrame';
import { ReminderIntervalPicker } from './ReminderIntervalPicker';

const STEPS = ['act', 'reminder'] as const;
type PeriodicStep = (typeof STEPS)[number];
/** The reminder time a new act starts on (the app's). */
const DEFAULT_SLOT = '20:00';
const MAX_TITLE = 200;

interface PeriodicActFormProps {
  context: WirdContext;
  /** Edit this act of the member's own; none adds a new one. */
  plan?: Plan;
  /** A new act from a suggestion: its title and its rhythm as the starting reminder. */
  suggestion?: SuggestionKey | null;
  /** Asked before a new act is saved: false shows the periodic limit instead (`onLimit`). Not used by an edit. */
  canAdd?: () => boolean;
  onLimit?: () => void;
  onDone: () => void;
  onCancel: () => void;
}

/**
 * «عمل دوري» (owner 2026-12-11; the app's PeriodicSteps): two short steps, «العمل» (its name, filled for a suggestion)
 * → «التذكير» («نذكّرك به» and «في أي وقت؟», hidden for «بلا تذكير»), then «احفظ العمل». The interval is an
 * `everyNDays` rule counted from the save day (reminder-interval.ts); an edit keeps the saved rule until the member picks
 * another interval. «بلا تذكير» keeps a monthly rule and turns off the act's switch of «التنبيهات»; a deed that comes
 * when something happens starts there. «صلاة الجمعة» or a Hijri rule keeps its own rule (shown in words).
 */
export function PeriodicActForm({ context, plan, suggestion = null, canAdd, onLimit, onDone, onCancel }: PeriodicActFormProps) {
  const t = useTranslations('practice.periodic');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const prayer = usePrayerTimesToday();
  const { today, snapshot } = context;
  const notify = notificationPrefsOf(snapshot.prefs);
  const muted = plan ? isSilentAct(plan, notify) : false;
  const fixedRule = plan ? fixedRuleOf(jumuaPlanOf([plan])?.id === plan.id, plan.rule) : null;
  const onEvent = suggestion ? suggestionOf(suggestion).rhythm === 'onEvent' : false;
  const [initial] = useState<ReminderInterval | null>(() => {
    if (plan) return intervalOfRule(plan.rule, muted);
    return suggestion ? intervalOf(suggestionChoice(suggestionOf(suggestion).rhythm)) : defaultInterval(false);
  });
  const [step, setStep] = useState<PeriodicStep>('act');
  const [saveError, setSaveError] = useState<string | null>(null);
  const headingRef = useFocusOnChange<HTMLHeadingElement>(step);

  const schema = useMemo(
    () =>
      z
        .object({
          title: z.string().trim().min(1, t('errors.title')).max(MAX_TITLE, t('errors.title')),
          choice: z.enum(REMINDER_CHOICES).nullable(),
          n: z.string(),
          unit: z.enum(INTERVAL_UNITS),
          slots: z.array(z.string()),
        })
        .superRefine((v, ctx) => {
          if (fixedRule) return;
          if (v.choice === 'other' && intervalDays({ choice: 'other', n: Number(v.n), unit: v.unit }) === null) {
            ctx.addIssue({ code: 'custom', path: ['n'], message: t('interval.otherError') });
          }
          if (v.choice !== 'none' && v.slots.length === 0) ctx.addIssue({ code: 'custom', path: ['slots'], message: t('errors.slots') });
        }),
    [t, fixedRule],
  );
  type Values = z.infer<typeof schema>;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: plan?.title ?? (suggestion ? t(`suggestions.${suggestion}.title`) : ''),
      choice: initial?.choice ?? null,
      n: String(initial?.n ?? 3),
      unit: initial?.unit ?? 'days',
      slots: plan ? slotChoices(plan) : [DEFAULT_SLOT],
    },
  });
  const [title, choice, n, unit, slots] = useWatch({ control: form.control, name: ['title', 'choice', 'n', 'unit', 'slots'] });
  const silent = !fixedRule && choice === 'none';
  const ruleText = useRuleWords();

  async function handleNext() {
    if (await form.trigger('title')) setStep('reminder');
  }

  function handleSave(values: Values) {
    setSaveError(null);
    const interval = values.choice ? { choice: values.choice, n: Number(values.n), unit: values.unit } : null;
    const rule = fixedRule ?? ruleToSave({ interval, initial, saved: plan?.rule, today });
    if (!rule) return setSaveError(t('interval.otherError'));
    // «بلا تذكير» hides the times: the act keeps the ones it had (a slot is required; nothing rings while muted).
    const chosen = silent && values.slots.length === 0 ? (plan ? slotChoices(plan) : [DEFAULT_SLOT]) : values.slots;
    const saved = plan ? saveEdit(plan, values.title.trim(), rule, chosen) : saveNew(values.title.trim(), rule, chosen);
    if (!saved) return;
    const mute = fixedRule ? muted : silent;
    if (mute !== muted) {
      updatePrefs((p) => ({ ...p, notify: { ...notificationPrefsOf(p), ...withActMuted(notificationPrefsOf(p), saved.id, mute) } }));
      void resendPushPrefs(locale);
    }
    toast.success(t(plan ? 'savedToast' : 'addedToast', { title: saved.title }));
    onDone();
  }

  function saveEdit(existing: Plan, newTitle: string, rule: Rule, chosen: readonly string[]): Plan | null {
    const ordered = orderedSlots(chosen);
    const next: Plan = { ...existing, title: newTitle, rule, slots: ordered.slots };
    if (ordered.slotAnchors) next.slotAnchors = ordered.slotAnchors;
    else delete next.slotAnchors;
    if (validatePlan(next) !== null) {
      setSaveError(t('errors.generic'));
      return null;
    }
    updateStore((store) => updatePlan(store, existing.id, () => next));
    return next;
  }

  function saveNew(newTitle: string, rule: Rule, chosen: readonly string[]): Plan | null {
    if (canAdd && !canAdd()) {
      onLimit?.();
      return null;
    }
    const ordered = orderedSlots(chosen);
    try {
      const created = createCustomPeriodic({ id: newUuid(), title: newTitle, rule, slots: ordered.slots, slotAnchors: ordered.slotAnchors, createdOn: today });
      updateStore((store) => upsertPlan(store, created));
      return created;
    } catch {
      setSaveError(t('errors.generic'));
      return null;
    }
  }

  const frame = { steps: STEPS, step, labelOf: (s: PeriodicStep) => t(`form.steps.${s}`), label: t('form.stepsLabel'), headingRef };
  return (
    <Form {...form}>
      {step === 'act' ? (
        <StepFrame
          {...frame}
          title={t('form.actTitle')}
          lead={t('form.actLead')}
          nextLabel={t('form.next')}
          onNext={() => void handleNext()}
          back={{ label: t('form.cancel'), onClick: onCancel }}
        >
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('customName')}</FormLabel>
                <FormControl>
                  <Input autoComplete="off" maxLength={MAX_TITLE} placeholder={t('customNameHint')} className="h-11" dir="auto" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </StepFrame>
      ) : (
        <StepFrame
          {...frame}
          eyebrow={title.trim()}
          title={t('interval.stepTitle')}
          nextLabel={t('form.save')}
          last
          onNext={() => void form.handleSubmit(handleSave)()}
          back={{ label: t('form.back'), onClick: () => setStep('act') }}
        >
          {fixedRule ? (
            <div className="flex flex-col gap-1">
              <p className="text-base font-medium">{t('interval.title')}</p>
              <p className="text-base">{ruleText(fixedRule)}</p>
            </div>
          ) : (
            <ReminderIntervalPicker
              choice={choice}
              n={n}
              unit={unit}
              onEvent={onEvent}
              savedRule={plan ? ruleText(plan.rule) : undefined}
              onChoice={(value) => form.setValue('choice', value)}
              onN={(value) => form.setValue('n', value)}
              onUnit={(value) => form.setValue('unit', value)}
            />
          )}
          {silent ? null : (
            <SlotChips
              legend={t('interval.time')}
              value={slots}
              onChange={(next) => form.setValue('slots', next, { shouldValidate: form.formState.isSubmitted })}
              anchors={suitableAnchors(undefined)}
              prayer={prayer}
              defaultTime={DEFAULT_SLOT}
              error={form.formState.errors.slots?.message ?? null}
            />
          )}
          {saveError ? (
            <p role="alert" className="text-sm text-destructive">
              {saveError}
            </p>
          ) : null}
        </StepFrame>
      )}
    </Form>
  );
}

/** A saved rule in words, for the form's «موعده الآن» line and a rule it keeps as is. */
function useRuleWords(): (rule: Rule | undefined) => string {
  const t = useTranslations('practice.periodic.rule');
  const tDays = useTranslations('practice.weekdays');
  const locale = useLocale();
  return (rule) => {
    if (rule?.kind === 'weekdays') return t('weekdays', { days: rule.days.map((d) => tDays(`d${d}`)).join(locale === 'en' ? ', ' : '، ') });
    if (rule?.kind === 'monthlyDay') return t('monthlyDay', { day: formatDigits(rule.day) });
    if (rule?.kind === 'everyNDays') return t('everyNDays', { count: rule.n, n: formatDigits(rule.n) });
    return t('other');
  };
}
