/**
 * The plan of «قضاء الفوائت» (moved from app/practice/qada.tsx so «فرائضي» can start one in place): what is left of each
 * prayer (owner round 8: one counter per prayer; an older total is split evenly here for the member to correct) and the
 * pace. «لا أعرف العدد بالضبط» opens an approximate estimate from a span (five prayers a
 * day; the member edits it before saving, and it says it is not a ruling), and the pace is held at what is left to make
 * up.
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  FARD_LABELS,
  FARD_PRAYERS,
  QADA_OWED_MAX,
  QADA_PER_DAY_MAX,
  qadaLeftByPrayer,
  qadaPlanFromLeft,
  qadaProgress,
  setQadaPlan,
  splitAmongPrayers,
  validateQadaPlan,
  type FardPrayer,
  type QadaKey,
  type QadaPlan,
  type QadaProgress,
} from '@thekra/practice-core';
import { parseLogAmount, toWesternDigits } from '@/lib/practice/format';
import { QADA_PACES } from '@/lib/practice/hub-view';
import { today, usePracticeStore } from '@/lib/practice/practice-store';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles } from '@/theme';
import { Button, ButtonPair, Chip, ErrorText, Field, Text, Wrap } from '@/ui';
import { QadaEstimateBox } from './QadaEstimateBox';

type Values = Record<FardPrayer, string>;

const makeStyles = () => ({
  stack: { gap: space.md },
  numInput: { writingDirection: 'ltr' as const, textAlign: 'center' as const },
});

const valuesOf = (left: Record<FardPrayer, number>): Values =>
  Object.fromEntries(FARD_PRAYERS.map((k) => [k, left[k] > 0 ? String(left[k]) : ''])) as Values;

/** What is left of each prayer; an older total not yet split is split evenly here, for the member to correct. */
function startingValues(progress: QadaProgress | null): { values: Values; split: number } {
  if (!progress) return { values: valuesOf(splitAmongPrayers(0)), split: 0 };
  const { left, unassigned } = qadaLeftByPrayer(progress);
  const share = splitAmongPrayers(unassigned);
  return { values: valuesOf(Object.fromEntries(FARD_PRAYERS.map((k) => [k, left[k] + share[k]])) as Record<FardPrayer, number>), split: unassigned };
}

interface IQadaPlanFormProps {
  initial?: QadaPlan;
  onDone: () => void;
  /** «إلغاء». */
  onCancel?: () => void;
}

export function QadaPlanForm({ initial, onDone, onCancel }: IQadaPlanFormProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const setStore = usePracticeStore((s) => s.setStore);
  const store = usePracticeStore((s) => s.store);
  const progress = initial ? qadaProgress(store, today()) : null;
  const [start] = useState(() => startingValues(progress));
  const [values, setValues] = useState<Values>(start.values);
  const [pace, setPace] = useState<string>(String(initial?.perDay ?? 1));
  const [estimating, setEstimating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const num = (v: string) => {
    const text = toWesternDigits(v).trim();
    return /^0*$/.test(text) ? 0 : (parseLogAmount(text) ?? Number.NaN);
  };
  const left = Object.fromEntries(FARD_PRAYERS.map((k) => [k, num(values[k])])) as Record<FardPrayer, number>;
  const leftTotal = FARD_PRAYERS.reduce((s, k) => s + (Number.isNaN(left[k]) ? 0 : left[k]), 0);
  // Once a count is typed, the pace is held at what is left to make up.
  const paces = leftTotal === 0 ? QADA_PACES : QADA_PACES.filter((p) => p <= leftTotal);
  const capped = leftTotal > 0 && num(pace) > leftTotal;

  function save() {
    const plan = qadaPlanFromLeft(left, capped ? leftTotal : num(pace), initial?.startedOn ?? today(), progress);
    const problem = FARD_PRAYERS.some((k) => Number.isNaN(left[k])) ? 'owed' : validateQadaPlan(plan);
    if (problem) {
      setError(problem.includes('perDay') ? t('habitsHub.qada.paceError', { max: QADA_PER_DAY_MAX }) : t('habitsHub.qada.owedError', { max: QADA_OWED_MAX }));
      return;
    }
    setStore((s) => setQadaPlan(s, plan));
    onDone();
  }

  function applyEstimate(estimated: Record<QadaKey, number>) {
    const share = splitAmongPrayers(estimated.any);
    setValues(valuesOf(Object.fromEntries(FARD_PRAYERS.map((k) => [k, estimated[k] + share[k]])) as Record<FardPrayer, number>));
    setEstimating(false);
    setError(null);
  }

  return (
    <View style={styles.stack}>
      {start.split > 0 ? <Text tone="muted">{t('homeLayout.qada.splitNote', { n: start.split })}</Text> : null}
      <Text variant="heading" accessibilityRole="header">
        {t('homeLayout.qada.leftTitle')}
      </Text>
      {FARD_PRAYERS.map((k) => (
        <Field
          key={k}
          label={FARD_LABELS[locale].prayers[k]}
          value={values[k]}
          onChangeText={(v) => {
            setValues((old) => ({ ...old, [k]: v }));
            setError(null);
          }}
          keyboardType="number-pad"
          maxLength={5}
          placeholder="0"
          style={styles.numInput}
        />
      ))}
      {!estimating ? <Button label={t('homeLayout.qada.estimate.open')} variant="outline" size="sm" onPress={() => setEstimating(true)} /> : null}
      {estimating ? <QadaEstimateBox onUse={applyEstimate} onClose={() => setEstimating(false)} /> : null}
      <Text variant="heading" accessibilityRole="header">
        {t('habitsHub.qada.paceTitle')}
      </Text>
      <Text variant="small" tone="muted">
        {t('habitsHub.qada.paceHint')}
      </Text>
      <Wrap>
        {paces.map((p) => (
          <Chip key={p} label={t('habitsHub.qada.perDay', { count: p })} selected={num(pace) === p} onPress={() => setPace(String(p))} />
        ))}
      </Wrap>
      <Field label={t('habitsHub.qada.paceOther')} value={pace} onChangeText={setPace} keyboardType="number-pad" maxLength={2} style={styles.numInput} />
      {capped ? (
        <Text variant="small" tone="muted">
          {t('homeLayout.qada.paceCapped', { pace: leftTotal })}
        </Text>
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <ButtonPair
        size="lg"
        primary={{ label: initial ? t('habitsHub.qada.save') : t('habitsHub.qada.start'), onPress: save }}
        secondary={onCancel ? { label: t('common.cancel'), onPress: onCancel } : null}
      />
    </View>
  );
}
