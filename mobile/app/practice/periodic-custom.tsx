/**
 * «عمل من عندك» (owner round 6, C-10: «اسمحله هو يضيف هون وتذكره فيها»): the member's own periodic act — a name, a
 * rhythm that is not daily (weekly days, every n days, or a day of the month) and the reminder times. A new act is
 * practice-core `createCustomPeriodic` (always periodic: outside the habits, the streak and the commitment); `?id=`
 * edits one (its name, rhythm and times). Saving toasts and returns to «الأعمال الدورية»; deleting is the trash icon on
 * its row there.
 *
 * Trial layouts: `?suggestion=` opens on a suggestion of periodic-suggestions.ts (its name and rhythm, both editable).
 * A فريضة of «فرائضي» keeps its own rule (shown in words, no rhythm picker) and its plan id joins the device's
 * `fardPeriodicPlans`. A saved rule the form cannot draw (a Hijri date) is kept as is too. The trial form is a short
 * stepper with no day question (`PeriodicSteps`: «العمل» → «التذكير»: how often, reminder-interval.ts); «بلا تذكير»
 * mutes the act with its switch of «التنبيهات» (`mutedActs`).
 */

import React, { useState } from 'react';
import { View } from 'react-native';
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
  weekday,
  type Plan,
  LIMITS,
} from '@thekra/practice-core';
import { SlotsEditor, WeekdayPicker, type SlotChoice } from '@/components/practice/editors';
import { PeriodicSteps, type ICustomActInput } from '@/components/practice/habits/PeriodicSteps';
import { ruleWords } from '@/components/practice/habits/PeriodicTab';
import { CUSTOM_RHYTHMS, customRhythmOf, customRule, type CustomRhythm, type CustomRhythmValues } from '@/lib/practice/hub-view';
import { fardKeyOf, fixedRuleOf, suggestionPrefill } from '@/lib/practice/periodic-suggestions';
import { parseLogAmount } from '@/lib/practice/format';
import { newPracticeId, today, usePracticeStore } from '@/lib/practice/practice-store';
import { muted } from '@/lib/practice/prefs';
import { useDateNames, useLimits } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles } from '@/theme';
import { ButtonPair, ErrorText, Field, Loading, Notice, PageHeader, Screen, SectionDivider, SegmentTabs, Text, toast } from '@/ui';

const makeStyles = () => ({
  group: { gap: space.md },
  num: { writingDirection: 'ltr' as const, textAlign: 'center' as const },
});

const leave = () => {
  if (router.canGoBack()) router.back();
  else router.replace('/habits?tab=periodic');
};

export default function CustomPeriodicScreen() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const names = useDateNames();
  const { id, suggestion } = useLocalSearchParams<{ id?: string; suggestion?: string }>();
  const hydrated = usePracticeStore((s) => s.hydrated);
  const plans = usePracticeStore((s) => s.store.plans);
  const fardPlans = usePracticeStore((s) => s.prefs.fardPeriodicPlans);
  const mutedActs = usePracticeStore((s) => s.prefs.mutedActs);
  const trial = usePracticeStore((s) => s.prefs.homeLayout !== 'current');
  const setStore = usePracticeStore((s) => s.setStore);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  const limits = useLimits();
  const existing = id ? plans.find((p) => p.id === id && isCustomPeriodic(p)) : undefined;
  const d = today();
  const [prefill] = useState(() => (existing ? null : suggestionPrefill(suggestion, weekday(d))));
  const fixedRule = fixedRuleOf(existing ? fardKeyOf(fardPlans, existing.id) : (prefill?.fard ?? null), existing?.rule);
  const [name, setName] = useState(existing?.title ?? (prefill ? t(prefill.titleKey) : ''));
  const [values, setValues] = useState<CustomRhythmValues>(() => prefill?.values ?? customRhythmOf(existing?.rule, weekday(d)));
  const [slots, setSlots] = useState<SlotChoice[]>(existing ? slotChoices(existing) : ['20:00']);
  const [error, setError] = useState<string | null>(null);
  if (!hydrated) return <Loading />;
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

  if (trial) {
    return (
      <PeriodicSteps
        title={pageTitle}
        existing={existing}
        initialName={name}
        initialSlots={slots}
        fixedRule={fixedRule}
        onEvent={prefill?.onEvent ?? false}
        muted={existing ? mutedActs.includes(periodicActKeyOf(existing) ?? '') : false}
        full={full}
        onSave={persist}
        onDone={leave}
      />
    );
  }

  function save() {
    setError(null);
    const title = name.trim();
    if (!title) return setError(t('habitsHub.custom.nameError'));
    const rule = fixedRule ?? customRule(values, d);
    if (!rule) return setError(t('habitsHub.custom.rhythmError'));
    if (slots.length === 0) return setError(t('practice.add.noSlots'));
    const problem = persist({ title, rule, slots });
    if (problem) return setError(t(problem));
    leave();
  }

  const setRhythm = (rhythm: CustomRhythm) => setValues((v) => ({ ...v, rhythm }));
  return (
    <Screen edges={['bottom']} keyboard>
      <PageHeader title={pageTitle} lead={t('habitsHub.custom.lead')} />
      {full ? <Notice>{t('habitsHub.periodic.full', { max: LIMITS.periodic })}</Notice> : null}
      <Field label={t('habitsHub.custom.name')} placeholder={t('habitsHub.custom.namePlaceholder')} value={name} onChangeText={setName} maxLength={200} />
      <View style={styles.group}>
        <Text variant="heading" accessibilityRole="header">
          {t('habitsHub.custom.rhythm')}
        </Text>
        {fixedRule ? (
          <Text variant="body">
            {fixedRule.kind === 'hijriYearly'
              ? `${fixedRule.day} ${names.hijriMonth(fixedRule.month)} · ${ruleWords(fixedRule, t, locale, names.weekday)}`
              : ruleWords(fixedRule, t, locale, names.weekday)}
          </Text>
        ) : (
          <SegmentTabs items={CUSTOM_RHYTHMS.map((r) => ({ key: r, label: t(`habitsHub.custom.rhythms.${r}`) }))} value={values.rhythm} onChange={setRhythm} />
        )}
        {prefill?.onEvent ? (
          <Text variant="small" tone="muted">
            {t('homeLayout.periodic.onEventHint')}
          </Text>
        ) : null}
        {fixedRule ? null : values.rhythm === 'weekly' ? (
          <WeekdayPicker value={values.days} onChange={(days) => setValues((v) => ({ ...v, days }))} />
        ) : values.rhythm === 'everyNDays' ? (
          <Field
            label={t('habitsHub.custom.everyN')}
            value={String(values.n)}
            onChangeText={(v) => setValues((old) => ({ ...old, n: parseLogAmount(v) ?? 0 }))}
            keyboardType="number-pad"
            maxLength={3}
            style={styles.num}
          />
        ) : (
          <Field
            label={t('habitsHub.custom.monthDay')}
            value={String(values.day)}
            onChangeText={(v) => setValues((old) => ({ ...old, day: parseLogAmount(v) ?? 0 }))}
            keyboardType="number-pad"
            maxLength={2}
            style={styles.num}
          />
        )}
      </View>
      <SectionDivider />
      <View style={styles.group}>
        <Text variant="heading" accessibilityRole="header">
          {t('habitsHub.custom.reminders')}
        </Text>
        <SlotsEditor slots={slots} onChange={setSlots} />
      </View>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <ButtonPair size="lg" primary={{ label: t('habitsHub.custom.save'), onPress: save, disabled: full }} secondary={{ label: t('common.cancel'), onPress: () => router.back() }} />
    </Screen>
  );
}
