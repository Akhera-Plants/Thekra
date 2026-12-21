/**
 * The frame of a short stepper (moved from «أضف», owner round 6: the reference's step indicator, our kit): numbered
 * circles with each step's one-word name (the current and the done ones filled, the row runs with the reading
 * direction), the step's title, its fields in a scroll view, and a footer with the main action and one optional
 * second action («تخطَّ»، «اختر لي»، «احفظ بالمقترح»). Used by «أضف» and the «عمل دوري» form.
 */

import React from 'react';
import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { GUTTER, radius, space, useStyles, type Theme } from '@/theme';
import { ButtonPair, PageHeader, Screen, Text, type PairAction } from '@/ui';

const makeStyles = (t: Theme) => ({
  steps: { flexDirection: 'row' as const, alignItems: 'flex-start' as const },
  stepItem: { flex: 1, minWidth: 0, alignItems: 'center' as const, gap: 4 },
  stepNum: { zIndex: 1, width: 28, height: 28, backgroundColor: t.colors.background, borderRadius: radius.full, borderWidth: 1, borderColor: t.colors.controlBorder, alignItems: 'center' as const, justifyContent: 'center' as const },
  stepNumOn: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  /** One hairline from the first circle's centre to the last one's, behind the circles (the same in both directions). */
  stepLine: { position: 'absolute' as const, top: 14, height: 1, backgroundColor: t.colors.border },
  intro: { gap: space.xs },
  frame: { paddingHorizontal: 0, paddingTop: 0 },
  scroll: { flex: 1 },
  body: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space['2xl'], gap: space['2xl'] },
  footer: { paddingHorizontal: GUTTER, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: t.colors.border, backgroundColor: t.colors.background },
});

interface IStepIndicatorProps<S extends string> {
  steps: readonly S[];
  step: S;
  labelOf: (step: S) => string;
}

/** The reference's indicator: numbered circles with each step's name; the current and the done ones filled. */
export function StepIndicator<S extends string>({ steps, step, labelOf }: IStepIndicatorProps<S>) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const index = steps.indexOf(step);
  const edge = `${50 / steps.length}%` as const;
  return (
    <View style={styles.steps} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: steps.length, now: index + 1 }} accessibilityLabel={t('habitsHub.add.stepOf', { n: index + 1, total: steps.length })}>
      <View style={[styles.stepLine, { left: edge, right: edge }]} />
      {steps.map((s, i) => (
        <View key={s} style={styles.stepItem}>
          <View style={[styles.stepNum, i <= index && styles.stepNumOn]}>
            <Text variant="caption" weight="medium" tone={i <= index ? 'inverse' : 'muted'}>
              {String(i + 1)}
            </Text>
          </View>
          <Text variant="caption" align="center" numberOfLines={1} tone={i === index ? 'default' : 'muted'} weight={i === index ? 'medium' : 'regular'}>
            {labelOf(s)}
          </Text>
        </View>
      ))}
    </View>
  );
}

interface IStepFrameProps<S extends string> extends IStepIndicatorProps<S> {
  eyebrow?: string;
  title: string;
  /** One action opposite the title, on its line («إضافة أخرى» in «العادة», owner round 8, W6). */
  titleAction?: React.ReactNode;
  lead?: string;
  example?: string;
  children: React.ReactNode;
  nextLabel: string;
  onNext: () => void;
  nextDisabled?: boolean;
  /** One second action beside the main one. */
  secondary?: PairAction | null;
}

export function StepFrame<S extends string>({
  steps,
  step,
  labelOf,
  eyebrow,
  title,
  titleAction,
  lead,
  example,
  children,
  nextLabel,
  onNext,
  nextDisabled,
  secondary,
}: IStepFrameProps<S>) {
  const styles = useStyles(makeStyles);
  const last = steps.indexOf(step) === steps.length - 1;
  return (
    <Screen edges={['bottom']} keyboard scroll={false} contentStyle={styles.frame}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <StepIndicator steps={steps} step={step} labelOf={labelOf} />
        <View style={styles.intro}>
          <PageHeader eyebrow={eyebrow} title={title} lead={lead} action={titleAction} />
          {example ? (
            <Text variant="small" tone="muted">
              {example}
            </Text>
          ) : null}
        </View>
        {children}
      </ScrollView>
      <View style={styles.footer}>
        <ButtonPair size="lg" primary={{ label: nextLabel, onPress: onNext, disabled: nextDisabled, arrow: !last }} secondary={secondary} />
      </View>
    </Screen>
  );
}
