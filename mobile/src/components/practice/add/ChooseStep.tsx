/**
 * «العادة», the first step of «أضف» (moved from app/practice/add.tsx): the catalog's habits not added yet (one hint
 * line, one example), the ones already added (each opens its page), and the second action that picks a habit for the
 * member («اختر لي»). `ChooseSkeleton` holds its place while the
 * catalog loads.
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { HardDrive } from 'lucide-react-native';
import { StoryLine } from '@/components/practice/hub/KnowledgeCards';
import { pick, type CatalogHabit, type UiLocale } from '@/lib/practice/catalog-types';
import { space, useStyles } from '@/theme';
import { ErrorText, ListRow, Notice, Screen, Section, Skeleton } from '@/ui';
import { StepFrame, StepIndicator } from '@/components/practice/steps/StepFrame';
import { HabitPicker, OwnHabitAdd, type IOwnHabitChoice } from '@/components/practice/add/AddFields';

const SKELETON_OPTIONS = ['a', 'b', 'c', 'd'];

const makeStyles = () => ({
  group: { gap: space.md },
});

interface IChooseStepProps<S extends string> {
  steps: readonly S[];
  step: S;
  labelOf: (step: S) => string;
  habits: readonly CatalogHabit[];
  locale: UiLocale;
  selectedKey: string | null;
  planByHabit: Map<string, string>;
  showStory: boolean;
  error: string | null;
  /** The label of the second action that picks a habit for the member. */
  pickForMeLabel: string;
  /** «إضافة أخرى» beside the title (owner round 8, W6): a habit the member names, or a listed one the name matches. */
  own: IOwnHabitChoice;
  onSelect: (key: string) => void;
  onNext: () => void;
  onPickForMe: () => void;
}

export function ChooseStep<S extends string>(props: IChooseStepProps<S>) {
  const { steps, step, labelOf, habits, locale, selectedKey, planByHabit, showStory, error, pickForMeLabel, own, onSelect, onNext, onPickForMe } = props;
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const available = habits.filter((h) => !planByHabit.has(h.key));
  const added = habits.filter((h) => planByHabit.has(h.key));
  // The list's search, kept here so «إضافة أخرى» beside the title opens on it.
  const [query, setQuery] = useState('');
  return (
    <StepFrame
      steps={steps}
      step={step}
      labelOf={labelOf}
      eyebrow={t('practice.add.title')}
      title={t('practice.onboarding.what.title')}
      titleAction={
        <OwnHabitAdd initialName={query.trim() || own.title} choice={own} habits={habits} locale={locale} isTaken={(key) => planByHabit.has(key)} />
      }
      lead={t('practice.onboarding.what.hint')}
      example={t('practice.onboarding.what.example')}
      nextLabel={t('practice.add.next')}
      onNext={onNext}
      nextDisabled={selectedKey === null}
      secondary={available.length > 0 ? { label: pickForMeLabel, onPress: onPickForMe } : null}
    >
      {showStory ? <StoryLine moment="lateStart" /> : null}
      <Notice icon={HardDrive}>{t('practice.privateNote')}</Notice>
      <HabitPicker
        habits={available}
        locale={locale}
        selectedKey={selectedKey}
        onSelect={onSelect}
        hintOf={(h) => pick(h, 'timeHint', locale) || t(`practice.basis.${h.basis}`)}
        own={own}
        query={query}
        onQuery={setQuery}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      {added.length > 0 ? (
        <Section title={t('practice.add.alreadyAdded')}>
          <View>
            {added.map((h) => (
              <ListRow
                key={h.key}
                title={pick(h, 'title', locale)}
                chevron
                onPress={() => {
                  const id = planByHabit.get(h.key);
                  if (id) router.replace(`/practice/plan/${id}`);
                }}
              />
            ))}
          </View>
        </Section>
      ) : null}
    </StepFrame>
  );
}

export function ChooseSkeleton<S extends string>({ steps, labelOf }: { steps: readonly S[]; labelOf: (step: S) => string }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const first = steps[0];
  return (
    <Screen edges={['bottom']} keyboard>
      {first !== undefined ? <StepIndicator steps={steps} step={first} labelOf={labelOf} /> : null}
      <View style={styles.group} accessibilityLabel={t('common.loading')}>
        <Skeleton width="35%" height={14} />
        <Skeleton width="80%" height={30} />
        <Skeleton width="60%" height={14} />
      </View>
      <View style={styles.group}>
        {SKELETON_OPTIONS.map((key) => (
          <Skeleton key={key} height={76} />
        ))}
      </View>
    </Screen>
  );
}
