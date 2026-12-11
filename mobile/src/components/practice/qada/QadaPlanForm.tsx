/**
 * The plan of «قضاء الفوائت» (moved from app/practice/qada.tsx so the trial «فرائضي» can start one in place): the prayers
 * owed (a total, or per prayer) and the pace. Trial layouts add two things: «لا أعرف العدد بالضبط» opens an approximate
 * estimate from a span (five prayers a day; the member edits it before saving, and it says it is not a ruling), and the
 * pace is held at what is left to make up.
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FARD_LABELS, FARD_PRAYERS, qadaProgress, QADA_KEYS, QADA_OWED_MAX, QADA_PER_DAY_MAX, setQadaPlan, validateQadaPlan, type QadaKey, type QadaPlan } from '@thekra/practice-core';
import { parseLogAmount } from '@/lib/practice/format';
import { QADA_PACES } from '@/lib/practice/hub-view';
import { today, usePracticeStore } from '@/lib/practice/practice-store';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles } from '@/theme';
import { ButtonPair, Chip, ErrorText, Field, SegmentTabs, Text, TextLink, Wrap } from '@/ui';
import { QadaEstimateBox } from './QadaEstimateBox';

type Mode = 'total' | 'perPrayer';
type Values = Record<QadaKey, string>;

const makeStyles = () => ({
  stack: { gap: space.md },
  numInput: { writingDirection: 'ltr' as const, textAlign: 'center' as const },
});

const valuesOf = (owed: Record<QadaKey, number> | undefined): Values =>
  Object.fromEntries(QADA_KEYS.map((k) => [k, owed && owed[k] > 0 ? String(owed[k]) : ''])) as Values;
const hasPerPrayer = (owed: Record<QadaKey, number>) => FARD_PRAYERS.some((k) => owed[k] > 0);

interface IQadaPlanFormProps {
  initial?: QadaPlan;
  onDone: () => void;
  /** A new plan's «إلغاء». */
  onCancel?: () => void;
}

export function QadaPlanForm({ initial, onDone, onCancel }: IQadaPlanFormProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const setStore = usePracticeStore((s) => s.setStore);
  const trial = usePracticeStore((s) => s.prefs.homeLayout !== 'current');
  const done = usePracticeStore((s) => (initial ? (qadaProgress(s.store, today())?.doneTotal ?? 0) : 0));
  const [mode, setMode] = useState<Mode>(initial && hasPerPrayer(initial.owed) ? 'perPrayer' : 'total');
  const [values, setValues] = useState<Values>(() => valuesOf(initial?.owed));
  const [pace, setPace] = useState<string>(String(initial?.perDay ?? 1));
  const [estimating, setEstimating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const num = (v: string) => parseLogAmount(v) ?? 0;

  function owedNow(): Record<QadaKey, number> {
    const owed = Object.fromEntries(QADA_KEYS.map((k) => [k, 0])) as Record<QadaKey, number>;
    if (mode === 'total') owed.any = num(values.any);
    else for (const k of FARD_PRAYERS) owed[k] = num(values[k]);
    return owed;
  }
  const owed = owedNow();
  const owedTotal = QADA_KEYS.reduce((s, k) => s + owed[k], 0);
  // Trial layouts, once a count is typed: the pace is held at what is left to make up.
  const remaining = trial && owedTotal > 0 ? Math.max(1, owedTotal - done) : null;
  const paces = remaining === null ? QADA_PACES : QADA_PACES.filter((p) => p <= remaining);
  const capped = remaining !== null && num(pace) > remaining;

  function save() {
    const perDay = capped && remaining !== null ? remaining : num(pace);
    const plan: QadaPlan = { owed, perDay, startedOn: initial?.startedOn ?? today() };
    const problem = validateQadaPlan(plan);
    if (problem) {
      setError(problem.includes('perDay') ? t('habitsHub.qada.paceError', { max: QADA_PER_DAY_MAX }) : t('habitsHub.qada.owedError', { max: QADA_OWED_MAX }));
      return;
    }
    setStore((s) => setQadaPlan(s, plan));
    onDone();
  }

  function applyEstimate(estimated: Record<QadaKey, number>) {
    setMode(hasPerPrayer(estimated) ? 'perPrayer' : 'total');
    setValues(valuesOf(estimated));
    setEstimating(false);
    setError(null);
  }

  const input = (k: QadaKey, label: string) => (
    <Field
      key={k}
      label={label}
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
  );

  return (
    <View style={styles.stack}>
      <SegmentTabs
        items={[
          { key: 'total', label: t('habitsHub.qada.modeTotal') },
          { key: 'perPrayer', label: t('habitsHub.qada.modePerPrayer') },
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === 'total' ? input('any', t('habitsHub.qada.totalLabel')) : FARD_PRAYERS.map((k) => input(k, FARD_LABELS[locale].prayers[k]))}
      {trial && !estimating ? <TextLink label={t('homeLayout.qada.estimate.open')} onPress={() => setEstimating(true)} /> : null}
      {trial && estimating ? <QadaEstimateBox onUse={applyEstimate} onClose={() => setEstimating(false)} /> : null}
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
          {t('homeLayout.qada.paceCapped', { pace: remaining })}
        </Text>
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <ButtonPair
        size="lg"
        primary={{ label: initial ? t('habitsHub.qada.save') : t('habitsHub.qada.start'), onPress: save }}
        secondary={!initial && onCancel ? { label: t('common.cancel'), onPress: onCancel } : null}
      />
    </View>
  );
}
