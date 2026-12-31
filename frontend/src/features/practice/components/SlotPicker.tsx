'use client';

import { useCallback, useId } from 'react';
import { Clock, Plus, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  anchorLabel,
  anchorRingTime,
  isPrayerAnchor,
  isValidTime,
  windowBounds,
  type DeedWindow,
  type PrayerAnchor,
  type PrayerTimesWithSunrise,
} from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleChip } from './steps/Chips';
import { TimeField, useClockText } from './TimeField';
import { formatDigits } from '@/lib/format/digits';
import { cn } from '@/lib/utils';
import { windowParts, type WindowPoint } from '@/lib/practice/windows';

const CUSTOM = 'custom';
const NONE = 'none';

/**
 * «من بعد الشروق إلى قبل الظهر», for the line under a habit and for the «outside the window» error; `reminderRange`
 * says it as the reminder's time («نذكّرك من … إلى …»).
 */
export function useWindowRange(key: 'range' | 'reminderRange' = 'range') {
  const t = useTranslations('practice.window');
  const point = ({ edge, side }: WindowPoint) => t('point', { side, edge: t(`edges.${edge}`) });
  return (window: DeedWindow) => {
    const { from, to } = windowParts(window);
    return t(key, { from: point(from), to: point(to) });
  };
}

interface WindowLineProps {
  window: DeedWindow | undefined;
  prayer: PrayerTimesWithSunrise | undefined;
  id?: string;
  /** A periodic act: the window is when we remind of it, not the deed's own time (a fast is not done after Isha). */
  reminder?: boolean;
}

/** One short line: when the deed suits (or, for a periodic act, when we remind), with the clock times when known. */
export function WindowLine({ window, prayer, id, reminder = false }: WindowLineProps) {
  const range = useWindowRange(reminder ? 'reminderRange' : 'range');
  const clockText = useClockText();
  if (!window) return null;
  const bounds = prayer ? windowBounds(window, prayer) : null;
  return (
    <p id={id} className="flex items-center gap-2 text-sm leading-7 text-muted-foreground">
      <Clock className="size-4 shrink-0 text-primary-text" aria-hidden />
      <span>
        {range(window)}
        {bounds ? (
          <>
            {' · '}
            <bdi>{`${clockText(bounds.from)}–${clockText(bounds.to)}`}</bdi>
          </>
        ) : null}
      </span>
    </p>
  );
}

interface SlotPickerProps {
  label: string;
  value: string;
  optional: boolean;
  /** Only these prayer anchors are offered (practice-core `anchorsFor(habit.window)`); none = a time field only. */
  anchors: readonly PrayerAnchor[];
  prayer: PrayerTimesWithSunrise | undefined;
  onChange: (value: string) => void;
  /** An error under the slot (a time outside the window). */
  error?: string | null;
  /** The habit is reminded before its prayer (catalog `beforePrayer`): «قبل الفجر» and its time. */
  beforePrayer?: boolean;
}

/**
 * One reminder slot: the prayer anchors that suit the deed («بعد الفجر»…, resolved from the city chosen in «أوقات
 * الصلاة», default times otherwise), then «وقت أختاره» with a time field; an optional slot may be «بدون».
 */
export function SlotPicker({ label, value, optional, anchors, prayer, onChange, error, beforePrayer = false }: SlotPickerProps) {
  const t = useTranslations('practice.onboarding');
  const english = useLocale() === 'en';
  const clockText = useClockText();
  const selectId = useId();
  const timeId = useId();
  const errorId = useId();
  const allowedAnchor = isPrayerAnchor(value) && anchors.includes(value);
  const mode = allowedAnchor ? value : isValidTime(value) ? CUSTOM : value === '' && optional ? NONE : CUSTOM;
  const describedBy = error ? errorId : undefined;
  const hasChoice = anchors.length > 0 || optional;
  const handleMode = useCallback(
    (next: string) => {
      if (next === NONE) onChange('');
      else if (next === CUSTOM) onChange(isValidTime(value) ? value : '');
      else onChange(next);
    },
    [onChange, value],
  );
  return (
    <div className="flex flex-col gap-2 text-sm">
      {hasChoice ? (
        <>
          <label htmlFor={selectId}>{label}</label>
          {/* The project's select, so its arrow sits like every other field's (owner round 8, W9). */}
          <Select value={mode} onValueChange={handleMode}>
            <SelectTrigger id={selectId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {anchors.map((anchor) => (
                <SelectItem key={anchor} value={anchor}>
                  {anchorLabel(anchor, english ? 'en' : 'ar', beforePrayer)}
                  {prayer ? ` (${clockText(anchorRingTime(anchor, prayer, beforePrayer))})` : ''}
                </SelectItem>
              ))}
              <SelectItem value={CUSTOM}>{t('customTime')}</SelectItem>
              {optional ? <SelectItem value={NONE}>{t('noSecondSlot')}</SelectItem> : null}
            </SelectContent>
          </Select>
        </>
      ) : null}
      {mode === CUSTOM ? (
        <>
          <label htmlFor={timeId} className={hasChoice ? 'sr-only' : undefined}>
            {hasChoice ? t('customTime') : label}
          </label>
          <TimeField id={timeId} label={hasChoice ? t('customTime') : label} value={value} invalid={Boolean(error)} describedBy={describedBy} onChange={onChange} />
        </>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface SlotChipsProps {
  legend: string;
  /** Prayer anchors and `HH:MM` times, as a plan's slots are chosen. */
  value: readonly string[];
  onChange: (slots: string[]) => void;
  /** The anchors that suit the deed (practice-core `anchorsFor`). */
  anchors: readonly PrayerAnchor[];
  prayer: PrayerTimesWithSunrise | undefined;
  /** The time «أضف وقتًا» starts on. */
  defaultTime: string;
  error?: string | null;
  /** The habit is reminded before its prayer (catalog `beforePrayer`): «قبل الفجر» and its time. */
  beforePrayer?: boolean;
}

/** Times a new «وقت أختاره» field tries after `defaultTime`, so two fields never start equal. */
const SPARE_TIMES = ['12:00', '18:00', '21:00', '06:00'];
const MAX_OWN_TIMES = 3;

/**
 * The reminder times as chips (the app's SlotsEditor): the prayer anchors that suit the deed first («بعد الفجر»…, with
 * the clock time once the city is known), then the member's own times, each a time field with its remove button, and
 * «أضف وقتًا». Several may be on.
 */
export function SlotChips({ legend, value, onChange, anchors, prayer, defaultTime, error, beforePrayer = false }: SlotChipsProps) {
  const tSetup = useTranslations('practice.setup');
  const clockText = useClockText();
  const english = useLocale() === 'en';
  const errorId = useId();
  const own = value.filter((slot) => !isPrayerAnchor(slot));
  const toggle = (slot: string) => onChange(value.includes(slot) ? value.filter((s) => s !== slot) : [...value, slot]);
  const nextTime = [defaultTime, ...SPARE_TIMES].find((time) => !value.includes(time)) ?? defaultTime;
  const replaceOwn = (index: number, time: string | null) => {
    let seen = -1;
    const next = value.flatMap((slot) => {
      if (isPrayerAnchor(slot)) return [slot];
      seen += 1;
      if (seen !== index) return [slot];
      return time === null ? [] : [time];
    });
    onChange(next);
  };
  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-1 text-base font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {anchors.map((anchor) => (
          <ToggleChip key={anchor} on={value.includes(anchor)} onToggle={() => toggle(anchor)}>
            {anchorLabel(anchor, english ? 'en' : 'ar', beforePrayer)}
            {prayer ? <bdi className="ms-1.5 text-muted-foreground tabular-nums">{clockText(anchorRingTime(anchor, prayer, beforePrayer))}</bdi> : null}
          </ToggleChip>
        ))}
      </div>
      {/* الأوقات بالساعة مجموعةٌ وحدها بعيدة عن الصلوات فوقها (صاحب المشروع، 2026-12-20). */}
      <div className={cn('flex flex-col gap-3', anchors.length > 0 && 'mt-3')}>
        {anchors.length > 0 ? <p className="text-sm font-medium">{tSetup('clockTimes')}</p> : null}
        {own.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {own.map((time, index) => (
              // A row is a position among the member's own times (a time has no identity of its own while it is edited).
              <OwnTimeRow key={index} index={index} time={time} invalid={Boolean(error)} describedBy={error ? errorId : undefined} onChange={replaceOwn} />
            ))}
          </ul>
        ) : null}
        {own.length < MAX_OWN_TIMES ? (
          <Button variant="outline" tone="primary" size="sm" className="self-start" icon={<Plus aria-hidden />} onClick={() => onChange([...value, nextTime])}>
            {tSetup('addTime')}
          </Button>
        ) : null}
      </div>
      {error ? (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

interface OwnTimeRowProps {
  index: number;
  time: string;
  invalid: boolean;
  describedBy?: string;
  /** A new time for this row, or null to remove it. */
  onChange: (index: number, time: string | null) => void;
}

function OwnTimeRow({ index, time, invalid, describedBy, onChange }: OwnTimeRowProps) {
  const t = useTranslations('practice.onboarding');
  const tSetup = useTranslations('practice.setup');
  const clockText = useClockText();
  const id = useId();
  const label = `${t('customTime')} ${formatDigits(index + 1)}`;
  return (
    <li className="flex flex-wrap items-center gap-2">
      <label htmlFor={id} className="min-w-24 text-sm text-muted-foreground">
        {label}
      </label>
      <TimeField id={id} label={label} value={time} invalid={invalid} describedBy={describedBy} onChange={(next) => onChange(index, next)} />
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        iconOnly
        icon={<X aria-hidden />}
        aria-label={tSetup('removeTime', { time: clockText(time) })}
        onClick={() => onChange(index, null)}
      />
    </li>
  );
}
