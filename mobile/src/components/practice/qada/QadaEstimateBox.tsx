/**
 * «تقدير تقريبي» of the trial qada plan (reports/القضاء ونماذج الإضافة.md, row 4): a span in years and months → about
 * five prayers a day for that span (hub-view.ts `qadaEstimate`). It fills the form, which the member edits and confirms
 * before saving. Labelled as an estimate that helps him organise, never a ruling.
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { parseLogAmount } from '@/lib/practice/format';
import { QADA_ESTIMATE_MAX_YEARS, qadaEstimate } from '@/lib/practice/hub-view';
import type { QadaKey } from '@thekra/practice-core';
import { radius, space, useStyles, type Theme } from '@/theme';
import { ButtonPair, Field, Text } from '@/ui';

const makeStyles = (t: Theme) => ({
  box: { gap: space.md, padding: space.lg, borderRadius: radius.card, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.card },
  fields: { flexDirection: 'row' as const, gap: space.md },
  field: { flex: 1 },
  numInput: { writingDirection: 'ltr' as const, textAlign: 'center' as const },
});

interface IQadaEstimateBoxProps {
  onUse: (owed: Record<QadaKey, number>) => void;
  onClose: () => void;
}

export function QadaEstimateBox({ onUse, onClose }: IQadaEstimateBoxProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [years, setYears] = useState('');
  const [months, setMonths] = useState('');
  const estimate = qadaEstimate(parseLogAmount(years) ?? 0, parseLogAmount(months) ?? 0);
  const typed = years.trim() !== '' || months.trim() !== '';
  return (
    <View style={styles.box}>
      <Text variant="heading" accessibilityRole="header">
        {t('homeLayout.qada.estimate.title')}
      </Text>
      <Text variant="body">{t('homeLayout.qada.estimate.question')}</Text>
      <View style={styles.fields}>
        <Field label={t('homeLayout.qada.estimate.years')} value={years} onChangeText={setYears} keyboardType="number-pad" maxLength={2} placeholder="0" style={styles.numInput} containerStyle={styles.field} />
        <Field label={t('homeLayout.qada.estimate.months')} value={months} onChangeText={setMonths} keyboardType="number-pad" maxLength={2} placeholder="0" style={styles.numInput} containerStyle={styles.field} />
      </View>
      {estimate ? (
        <Text variant="body" weight="medium" accessibilityLiveRegion="polite">
          {t('homeLayout.qada.estimate.result', { count: estimate.total })}
        </Text>
      ) : typed ? (
        <Text variant="small" tone="muted">
          {t('homeLayout.qada.estimate.range', { max: QADA_ESTIMATE_MAX_YEARS })}
        </Text>
      ) : null}
      <Text variant="small" tone="muted">
        {t('homeLayout.qada.estimate.note')}
      </Text>
      <ButtonPair
        primary={{ label: t('homeLayout.qada.estimate.use'), onPress: () => estimate && onUse(estimate.owed), disabled: !estimate }}
        secondary={{ label: t('common.cancel'), onPress: onClose }}
      />
    </View>
  );
}
