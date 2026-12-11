'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { formatDigits } from '@/lib/format/digits';
import {
  INTERVAL_PRESETS,
  INTERVAL_UNITS,
  intervalDays,
  intervalWords,
  OTHER_MAX,
  OTHER_MIN,
  type IntervalUnit,
  type ReminderChoice,
} from '@/lib/practice/reminder-interval';
import { ChoiceChips } from '../steps/Chips';

interface ReminderIntervalPickerProps {
  choice: ReminderChoice | null;
  /** «مدة أخرى»: the number as typed. */
  n: string;
  unit: IntervalUnit;
  onChoice: (choice: ReminderChoice) => void;
  onN: (n: string) => void;
  onUnit: (unit: IntervalUnit) => void;
  /** A deed that comes when something happens: «بلا تذكير» comes first. */
  onEvent: boolean;
  /** The saved rule in words, shown while nothing is chosen. */
  savedRule?: string;
}

/**
 * «نذكّرك به» (the app's ReminderIntervalPicker): one choice among «كل أسبوع» · «كل أسبوعين» · «كل شهر» · «كل ثلاثة
 * أشهر» · «مدة أخرى» and «بلا تذكير» (first for a deed that comes when something happens). «مدة أخرى» is a number and a
 * unit («أيام | أسابيع | أشهر»), and the line under it agrees with the number («كل يومين»، «كل 3 أيام»، «كل 11 يومًا»).
 * Never a day of the week or of the month.
 */
export function ReminderIntervalPicker({ choice, n, unit, onChoice, onN, onUnit, onEvent, savedRule }: ReminderIntervalPickerProps) {
  const t = useTranslations('practice.periodic.interval');
  const lineId = useId();
  const countId = useId();
  const choices: ReminderChoice[] = onEvent ? ['none', ...INTERVAL_PRESETS, 'other'] : [...INTERVAL_PRESETS, 'other', 'none'];
  const interval = choice ? { choice, n: Number(n), unit } : null;
  const valid = interval ? intervalDays(interval) !== null : false;
  const words = interval && valid ? intervalWords(interval) : null;
  const every = words ? (words.count === undefined ? t(words.key) : t(words.key, { count: words.count, n: formatDigits(words.count) })) : '';

  return (
    <div className="flex flex-col gap-4">
      <ChoiceChips
        legend={t('title')}
        options={choices.map((value) => ({ value, label: t(`choices.${value}`) }))}
        value={choice}
        onChange={onChoice}
        describedBy={lineId}
      />
      {choice === 'other' ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border p-4">
          <div className="flex flex-col gap-1">
            <label htmlFor={countId} className="text-sm font-medium">
              {t('otherCount', { min: formatDigits(OTHER_MIN), max: formatDigits(OTHER_MAX) })}
            </label>
            <Input
              id={countId}
              type="number"
              inputMode="numeric"
              dir="ltr"
              min={OTHER_MIN}
              max={OTHER_MAX}
              value={n}
              aria-invalid={!valid || undefined}
              aria-describedby={lineId}
              className="h-11 w-28 text-center"
              onChange={(e) => onN(e.target.value)}
            />
          </div>
          <ChoiceChips
            legend={t('unit')}
            hideLegend
            options={INTERVAL_UNITS.map((value) => ({ value, label: t(`units.${value}`) }))}
            value={unit}
            onChange={onUnit}
          />
        </div>
      ) : null}
      <p id={lineId} aria-live="polite" className={choice !== null && !valid ? 'text-sm text-destructive' : 'text-sm leading-7 text-muted-foreground'}>
        {choice === null
          ? (savedRule ? t('savedRule', { rule: savedRule }) : null)
          : choice === 'none'
            ? t('noneHint')
            : valid
              ? `${t('summary', { every })} ${t('fromSaveDay')}`
              : t('otherError')}
      </p>
    </div>
  );
}
