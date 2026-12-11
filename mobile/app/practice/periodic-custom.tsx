/**
 * «عمل من عندك» (owner round 6, C-10: «اسمحله هو يضيف هون وتذكره فيها»): the member's own periodic act — a name, how
 * often to be reminded and the reminder times. A new act is practice-core `createCustomPeriodic` (always periodic:
 * outside the habits, the streak and the commitment); `?id=` edits one. Saving toasts and returns to «الأعمال الدورية»;
 * deleting is the trash icon on its row there.
 *
 * `?suggestion=` opens on a suggestion of periodic-suggestions.ts (its name, editable). A فريضة of «فرائضي» keeps its
 * own rule (shown in words, no interval) and its plan id joins the device's `fardPeriodicPlans`. A saved rule the form
 * cannot draw (a Hijri date) is kept as is too. The form is a short stepper with no day question (`PeriodicSteps`:
 * «العمل» → «التذكير»: how often, reminder-interval.ts); «بلا تذكير» mutes the act with its switch of «التنبيهات»
 * (`mutedActs`).
 */

import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  createCustomPeriodic,
  isCustomPeriodic,
  orderedSlots,
  periodicActKeyOf,
  slotChoices,
  updatePlan,
  upsertPlan,
  validatePlan,
  type Plan,
} from '@thekra/practice-core';
import { PeriodicSteps, type ICustomActInput } from '@/components/practice/habits/PeriodicSteps';
import { fardKeyOf, fixedRuleOf, suggestionPrefill } from '@/lib/practice/periodic-suggestions';
import { newPracticeId, today, usePracticeStore } from '@/lib/practice/practice-store';
import { muted } from '@/lib/practice/prefs';
import { useLimits } from '@/lib/practice/use-habits-hub';
import { Loading, toast } from '@/ui';

const DEFAULT_SLOTS = ['20:00'];

const leave = () => {
  if (router.canGoBack()) router.back();
  else router.replace('/habits?tab=periodic');
};

export default function CustomPeriodicScreen() {
  const { t } = useTranslation();
  const { id, suggestion } = useLocalSearchParams<{ id?: string; suggestion?: string }>();
  const hydrated = usePracticeStore((s) => s.hydrated);
  const plans = usePracticeStore((s) => s.store.plans);
  const fardPlans = usePracticeStore((s) => s.prefs.fardPeriodicPlans);
  const mutedActs = usePracticeStore((s) => s.prefs.mutedActs);
  const setStore = usePracticeStore((s) => s.setStore);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  const limits = useLimits();
  const existing = id ? plans.find((p) => p.id === id && isCustomPeriodic(p)) : undefined;
  const d = today();
  const [prefill] = useState(() => (existing ? null : suggestionPrefill(suggestion)));
  if (!hydrated) return <Loading />;
  const fixedRule = fixedRuleOf(existing ? fardKeyOf(fardPlans, existing.id) : (prefill?.fard ?? null), existing?.rule);
  const full = !existing && !limits.canAdd('periodic');
  const pageTitle = existing ? t('habitsHub.custom.editTitle') : prefill ? t('habitsHub.periodic.addTitle') : t('habitsHub.periodic.custom');

  /** Writes the act; an error key when it cannot be saved, else null. */
  function persist(input: ICustomActInput): string | null {
    const ordered = orderedSlots(input.slots);
    let plan: Plan;
    if (existing) {
      plan = { ...existing, title: input.title, rule: input.rule, slots: ordered.slots };
      if (ordered.slotAnchors) plan.slotAnchors = ordered.slotAnchors;
      else delete plan.slotAnchors;
      if (validatePlan(plan) !== null) return 'habitsHub.custom.rhythmError';
      const next = plan;
      setStore((s) => updatePlan(s, existing.id, () => next));
      toast(t('habitsHub.custom.savedToast', { act: input.title }));
    } else {
      try {
        plan = createCustomPeriodic({ id: newPracticeId(), title: input.title, rule: input.rule, slots: ordered.slots, slotAnchors: ordered.slotAnchors, createdOn: d });
      } catch {
        return 'habitsHub.custom.rhythmError';
      }
      const created = plan;
      setStore((s) => upsertPlan(s, created));
      const fard = prefill?.fard;
      if (fard) setPrefs((p) => ({ ...p, fardPeriodicPlans: { ...p.fardPeriodicPlans, [fard]: created.id } }));
      toast(t('habitsHub.custom.addedToast', { act: input.title }));
    }
    const actKey = periodicActKeyOf(plan);
    const mute = input.mute;
    if (mute !== undefined && actKey) setPrefs((p) => ({ ...p, mutedActs: muted(p.mutedActs, actKey, mute) }));
    return null;
  }

  return (
    <PeriodicSteps
      title={pageTitle}
      existing={existing}
      initialName={existing?.title ?? (prefill ? t(prefill.titleKey) : '')}
      initialSlots={existing ? slotChoices(existing) : DEFAULT_SLOTS}
      fixedRule={fixedRule}
      onEvent={prefill?.onEvent ?? false}
      monthly={prefill?.monthly}
      muted={existing ? mutedActs.includes(periodicActKeyOf(existing) ?? '') : false}
      full={full}
      onSave={persist}
      onDone={leave}
    />
  );
}
