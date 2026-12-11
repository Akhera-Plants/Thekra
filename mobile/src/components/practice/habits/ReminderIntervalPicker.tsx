/**
 * «نذكّرك به» (reminder-interval.ts): one choice among «كل أسبوع» · «كل أسبوعين» · «كل شهر» · «كل ثلاثة أشهر» ·
 * «مدة أخرى» and «بلا تذكير» (first for a deed that comes when something happens). «مدة أخرى» is a number and a unit
 * («أيام | أسابيع | أشهر»), and the line under it agrees with the number («كل يومين»، «كل 3 أيام»، «كل 11 يومًا»).
 * Never a day of the week or of the month. With no choice yet (a saved rule the chips cannot show), it says the saved
 * rhythm in words.
 */

import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { parseLogAmount } from '@/lib/practice/format';
import {
  INTERVAL_PRESETS,
  INTERVAL_UNITS,
  intervalDays,
  intervalOf,
  intervalWords,
  OTHER_MAX,
  type IntervalUnit,
  type ReminderChoice,
  type ReminderInterval,
} from '@/lib/practice/reminder-interval';
import { space, useStyles } from '@/theme';
import { Chip, ErrorText, Field, SegmentTabs, Text, Wrap } from '@/ui';

const makeStyles = () => ({
  group: { gap: space.md },
  num: { writingDirection: 'ltr' as const, textAlign: 'center' as const },
});

interface IReminderIntervalPickerProps {
  value: ReminderInterval | null;
  onChange: (value: ReminderInterval) => void;
  /** A deed that comes when something happens: «بلا تذكير» comes first. */
  onEvent: boolean;
  /** The saved rule in words, shown while nothing is chosen. */
  savedRule?: string;
}

export function ReminderIntervalPicker({ value, onChange, onEvent, savedRule }: IReminderIntervalPickerProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const choices: ReminderChoice[] = onEvent ? ['none', ...INTERVAL_PRESETS, 'other'] : [...INTERVAL_PRESETS, 'other', 'none'];
  const words = value ? intervalWords(value) : null;
  const valid = value ? intervalDays(value) !== null : false;
  const pick = (choice: ReminderChoice) => onChange(value?.choice === 'other' && choice === 'other' ? value : { ...(value ?? intervalOf(choice)), choice });
  return (
    <View style={styles.group}>
      <Text variant="heading" accessibilityRole="header">
        {t('homeLayout.interval.title')}
      </Text>
      <View accessibilityRole="radiogroup">
        <Wrap>
          {choices.map((c) => (
            <Chip key={c} label={t(`homeLayout.interval.choices.${c}`)} selected={value?.choice === c} onPress={() => pick(c)} />
          ))}
        </Wrap>
      </View>
      {value?.choice === 'other' ? (
        <View style={styles.group}>
          <Field
            label={t('homeLayout.interval.otherCount', { max: OTHER_MAX })}
            value={value.n > 0 ? String(value.n) : ''}
            onChangeText={(v) => onChange({ ...value, n: parseLogAmount(v) ?? 0 })}
            keyboardType="number-pad"
            maxLength={3}
            style={styles.num}
          />
          <SegmentTabs<IntervalUnit>
            items={INTERVAL_UNITS.map((u) => ({ key: u, label: t(`homeLayout.interval.units.${u}`) }))}
            value={value.unit}
            onChange={(unit) => onChange({ ...value, unit })}
          />
        </View>
      ) : null}
      {value === null && savedRule ? (
        <Text variant="small" tone="muted">
          {t('homeLayout.interval.savedRule', { rule: savedRule })}
        </Text>
      ) : value?.choice === 'none' ? (
        <Text variant="small" tone="muted">
          {t('homeLayout.interval.noneHint')}
        </Text>
      ) : value && words && valid ? (
        <Text variant="small" tone="muted">
          {`${t('homeLayout.interval.summary', { every: t(words.key, words.count === undefined ? undefined : { count: words.count }) })} ${t('homeLayout.interval.fromSaveDay')}`}
        </Text>
      ) : value ? (
        <ErrorText>{t('homeLayout.interval.otherError')}</ErrorText>
      ) : null}
    </View>
  );
}
