'use client';

import { useId, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  ANCHOR_LABELS,
  FREE_MINUTE_CHOICES,
  isPrayerAnchor,
  MAX_LOOP_TEXT,
  orderedSlots,
  slotChoices,
  SELF_MESSAGE_MAX_LENGTH,
  SELF_MESSAGES_MAX,
} from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatDigits } from '@/lib/format/digits';
import { normalizeArabicText } from '@/lib/texts/quote-text';
import type { Distance } from '@/lib/practice/plans';
import type { PracticeHabit } from '@/lib/types/practice';
import { cn } from '@/lib/utils';
import { ChoiceChips, ToggleChip } from '../steps/Chips';

/** A quiet line with the strategy of the moment (F-12 a). */
export function StrategyLine({ idea }: { idea: string }) {
  const t = useTranslations('practice.setup');
  return (
    <p className="rounded-xl border-s-2 border-primary bg-secondary/60 px-4 py-2.5 text-sm leading-7">
      <span className="font-medium text-primary-text">{t('strategy')}: </span>
      {idea}
    </p>
  );
}

interface HabitChoicesProps {
  habits: readonly PracticeHabit[];
  value: string;
  onChange: (key: string) => void;
  error?: string;
  /** The muted line under a habit's name; its time hint when absent. */
  detail?: (habit: PracticeHabit) => string | undefined;
}

/**
 * «العادة»: the habits not added yet, one card each (a radio group: the arrow keys move the choice). The written habits
 * first; then, under «سائر الطاعات», every other good deed (owner round 7, `PracticeHabit.generic`) with a search field.
 */
export function HabitChoices({ habits, value, onChange, error, detail }: HabitChoicesProps) {
  const t = useTranslations('practice.onboarding');
  const tDeeds = useTranslations('goodDeeds');
  const english = useLocale() === 'en';
  const errorId = useId();
  const deedsId = useId();
  const [query, setQuery] = useState('');
  const written = habits.filter((h) => !h.generic);
  const fromDeeds = habits.filter((h) => h.generic);
  const comparable = (text: string) => (english ? text.toLowerCase() : normalizeArabicText(text));
  const needle = comparable(query.trim());
  const shown = needle ? fromDeeds.filter((h) => comparable(english ? h.titleEn : h.titleAr).includes(needle)) : fromDeeds;
  const card = (h: PracticeHabit) => (
    <HabitCard
      key={h.key}
      habit={h}
      title={english ? h.titleEn : h.titleAr}
      detail={detail ? detail(h) : english ? h.timeHintEn : h.timeHintAr}
      checked={value === h.key}
      onChange={onChange}
    />
  );
  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={error ? errorId : undefined}>
      <legend className="sr-only">{t('what.title')}</legend>
      {written.length > 0 ? <ul className="grid gap-3 sm:grid-cols-2">{written.map(card)}</ul> : null}
      {fromDeeds.length > 0 ? (
        <section aria-labelledby={deedsId} className="mt-4 flex flex-col gap-3">
          <h3 id={deedsId} className="text-lg font-medium">
            {tDeeds('indexHeading')}
          </h3>
          <label className="search-field">
            <Search aria-hidden />
            {/* Enter filters; it does not submit the step. */}
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => (event.key === 'Enter' ? event.preventDefault() : undefined)}
              placeholder={tDeeds('searchPlaceholder')}
              aria-label={tDeeds('searchPlaceholder')}
              autoComplete="off"
            />
          </label>
          {shown.length > 0 ? (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{shown.map(card)}</ul>
          ) : (
            <p className="text-sm text-muted-foreground" role="status">
              {tDeeds('noResults')}
            </p>
          )}
        </section>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

interface HabitCardProps {
  habit: PracticeHabit;
  title: string;
  detail: string | undefined;
  checked: boolean;
  onChange: (key: string) => void;
}

function HabitCard({ habit, title, detail, checked, onChange }: HabitCardProps) {
  return (
    <li>
      <label
        className={cn(
          'flex h-full cursor-pointer items-start gap-3 rounded-xl border border-border bg-card has-[:checked]:border-primary has-[:checked]:bg-secondary/40 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
          habit.generic ? 'px-3.5 py-3' : 'p-4',
        )}
      >
        <input type="radio" name="habit" className="mt-1.5 size-4 shrink-0 accent-primary" checked={checked} onChange={() => onChange(habit.key)} />
        <span className="flex flex-col gap-1">
          <span className={habit.generic ? 'text-base font-medium' : 'text-lg font-medium'}>{title}</span>
          {detail ? <span className="text-sm text-muted-foreground">{detail}</span> : null}
        </span>
      </label>
    </li>
  );
}

const DISTANCES: Distance[] = ['far', 'near'];

interface AmountFieldsProps {
  distance: Distance;
  onDistance: (d: Distance) => void;
  /** The start amount for the chosen distance, in words. */
  startLabel: string;
  amountLabel: (n: number) => string;
  startAmount: number;
  minimum: number;
  onMinimum: (n: number) => void;
  /** قدر البداية واحد لمن بعُد عنها ومن قرُب، فلا يُسأل عن القرب. */
  sameStart?: boolean;
}

/** «ما مدى قربك من هذه العادة الآن؟» → the very small start, then «القدر الأدنى». */
export function AmountFields({ distance, onDistance, startLabel, amountLabel, startAmount, minimum, onMinimum, sameStart }: AmountFieldsProps) {
  const tSetup = useTranslations('practice.setup');
  const tAdd = useTranslations('practice.addFlow');
  const minimumId = useId();
  return (
    <>
      {sameStart ? null : (
        <ChoiceChips legend={tSetup('distanceQuestion')} hideLegend options={DISTANCES.map((d) => ({ value: d, label: tSetup(d) }))} value={distance} onChange={onDistance} />
      )}
      <p className="next-step !mt-0" role="status">
        {tAdd(sameStart ? 'startAmountSame' : distance === 'near' ? 'startAmountNear' : 'startAmount', { amount: startLabel })}
      </p>
      {/* قدرٌ لا ينقص عن واحد لا يُسأل عن أدناه. */}
      {startAmount > 1 ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={minimumId} className="text-base font-medium">
            {tAdd('minimum')}
          </label>
          <Select value={String(minimum)} onValueChange={(v) => onMinimum(Number(v))}>
            <SelectTrigger id={minimumId} className="h-11 w-52" aria-describedby={`${minimumId}-hint`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: startAmount }, (_, i) => i + 1).map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {amountLabel(n)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p id={`${minimumId}-hint`} className="text-sm leading-7 text-muted-foreground">
            {tAdd('minimumHint')}
          </p>
        </div>
      ) : null}
    </>
  );
}

/** The tappable plans of «يوم صعب» (`practice.addFlow.hardDay.plans.<key>`): each fills «إذا منعك شيء». */
const HARD_DAY_PLANS = ['minimum', 'later'] as const;

interface HardDayFieldsProps {
  ifThen: string;
  onIfThen: (v: string) => void;
  message: string;
  onMessage: (v: string) => void;
  /** «رسائلي إلى نفسي» holds its maximum already. */
  messagesFull: boolean;
}

/** «يوم صعب»: «إذا منعك شيء، فماذا تفعل؟» (a tap on a plan fills it) and one line to read on a hard day. */
export function HardDayFields({ ifThen, onIfThen, message, onMessage, messagesFull }: HardDayFieldsProps) {
  const t = useTranslations('practice.onboarding');
  const tAdd = useTranslations('practice.addFlow');
  const ifThenId = useId();
  const messageId = useId();
  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor={ifThenId} className="text-base font-medium">
          {t('loop.ifThen')}
        </label>
        <Input id={ifThenId} value={ifThen} maxLength={MAX_LOOP_TEXT} placeholder={t('loop.ifThenExample')} className="h-11" dir="auto" onChange={(e) => onIfThen(e.target.value)} />
        <div className="flex flex-wrap gap-2" role="group" aria-label={tAdd('hardDay.plansLabel')}>
          {HARD_DAY_PLANS.map((key) => {
            const text = tAdd(`hardDay.plans.${key}`);
            return (
              <ToggleChip key={key} on={ifThen === text} onToggle={() => onIfThen(ifThen === text ? '' : text)}>
                {text}
              </ToggleChip>
            );
          })}
        </div>
      </div>
      {messagesFull ? (
        <p className="text-sm leading-7 text-muted-foreground">{tAdd('message.full', { max: formatDigits(SELF_MESSAGES_MAX) })}</p>
      ) : (
        <div className="flex flex-col gap-1">
          <label htmlFor={messageId} className="text-base font-medium">
            {tAdd('message.title')}
          </label>
          <p id={`${messageId}-hint`} className="text-sm leading-7 text-muted-foreground">
            {tAdd('hardDay.messageHint')}
          </p>
          <Textarea id={messageId} rows={3} maxLength={SELF_MESSAGE_MAX_LENGTH} value={message} dir="auto" aria-describedby={`${messageId}-hint`} onChange={(e) => onMessage(e.target.value)} />
        </div>
      )}
    </>
  );
}

/** The reminder times in words: «بعد الفجر، 21:00». */
export function useSlotsText(): (slots: readonly string[]) => string {
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  // In the order they ring (as they are saved).
  return (slots) =>
    slotChoices(orderedSlots(slots))
      .map((s) => (isPrayerAnchor(s) ? ANCHOR_LABELS[locale][s] : formatDigits(s)))
      .join(locale === 'ar' ? '، ' : ', ');
}

export interface ReviewRow<S extends string> {
  label: string;
  value: string;
  step: S;
}

/** What will be saved; each row opens its step («عدّل»). */
export function ReviewRows<S extends string>({ rows, onJump }: { rows: readonly ReviewRow<S>[]; onJump: (step: S) => void }) {
  const t = useTranslations('practice.addFlow.review');
  return (
    <ul className="flex flex-col divide-y divide-border border-y border-border">
      {rows.map((row) => (
        <li key={row.label}>
          <button
            type="button"
            onClick={() => onJump(row.step)}
            className="flex min-h-14 w-full items-center gap-3 rounded-lg px-1 py-3 text-start transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm text-muted-foreground">{row.label}</span>
              <span className="text-base break-words" dir="auto">
                {row.value}
              </span>
            </span>
            <span className="text-sm text-primary-text">{t('edit')}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground rtl:-scale-x-100" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** «٣٠ دقيقة»، «دقيقتان»: minutes in words (`practice.addFlow.load.minutes`). */
export function useMinutesText(): (n: number) => string {
  const t = useTranslations('practice.addFlow.load');
  return (n) => t('minutes', { count: n, n: formatDigits(n) });
}

interface EstimateFieldProps {
  /** What the member typed; null while the estimate is left as offered. */
  value: string | null;
  /** The catalog's estimate for the start amount, in minutes (0: none of its own). */
  estimate: number;
  /** The start amount in words («ركعتان»). */
  amount: string;
  onChange: (value: string) => void;
  error?: string;
}

/**
 * «وقتها المتوقع» in «القدر» (owner 2026-12-21): our estimate for the start amount, to keep or change. Digits only,
 * Arabic-Indic ones folded to Western.
 */
export function EstimateField({ value, estimate, amount, onChange, error }: EstimateFieldProps) {
  const t = useTranslations('practice.addFlow.estimate');
  const minutes = useMinutesText();
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-base font-medium">
        {t('label')}
      </label>
      <p id={`${id}-hint`} className="text-sm leading-7 text-muted-foreground">
        {estimate > 0 ? t('hint', { amount, time: minutes(estimate) }) : t('none')}
      </p>
      <Input
        id={id}
        inputMode="numeric"
        maxLength={3}
        value={value ?? String(estimate)}
        className="h-11 w-28"
        aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
        aria-invalid={error ? true : undefined}
        onChange={(e) => onChange(formatDigits(e.target.value).replace(/\D/g, ''))}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface FreeChoicesProps {
  legend: string;
  value: number | null;
  onChange: (minutes: number) => void;
}

/** «كم دقيقة حرة لديك في اليوم؟»: practice-core `FREE_MINUTE_CHOICES`, in «أضف» and in the settings. */
export function FreeChoices({ legend, value, onChange }: FreeChoicesProps) {
  const minutes = useMinutesText();
  return (
    <ChoiceChips
      legend={legend}
      options={FREE_MINUTE_CHOICES.map((m) => ({ value: String(m), label: minutes(m) }))}
      value={value === null ? null : String(value)}
      onChange={(m) => onChange(Number(m))}
    />
  );
}

interface LoadCheckProps {
  /** Known (saved, or chosen here and saved with the habit), else null. */
  free: number | null;
  /** The free minutes are already saved: no question, only the result. */
  asked: boolean;
  onFree: (minutes: number) => void;
  /** The habits' minutes on the busiest day of the week, with this one added (practice-core `weekPeakLoad`). */
  load: number;
  /** Opens «القدر», to lower the amount when the habits pass the free time. */
  onLower: () => void;
}

/**
 * The load check of «المراجعة» (F-28 a; owner 2026-12-21): the free minutes asked once, with the first habit; then the
 * habits' time against them, a quiet line while it fits and a gentle note with «قلّل القدر» once it passes them.
 */
export function LoadCheck({ free, asked, onFree, load, onLower }: LoadCheckProps) {
  const t = useTranslations('practice.addFlow.load');
  const tSetup = useTranslations('practice.setup');
  const minutes = useMinutesText();
  const over = free !== null && load > free;
  return (
    <div className="flex flex-col gap-3">
      {asked ? null : (
        <>
          <FreeChoices legend={tSetup('freeMinutesQuestion')} value={free} onChange={onFree} />
          <p className="text-sm leading-7 text-muted-foreground">{tSetup('freeMinutesHint')}</p>
        </>
      )}
      {free === null ? null : (
        <div className="flex flex-col gap-2" role="status">
          <p className="text-sm leading-7">{t('line', { load: minutes(load), free: minutes(free) })}</p>
          {over ? (
            <div className="next-step !mt-0 flex flex-col items-start gap-2">
              <p>{t('over')}</p>
              <Button variant="outline" tone="primary" size="sm" onClick={onLower}>
                {t('lower')}
              </Button>
            </div>
          ) : (
            <p className="text-sm leading-7 text-muted-foreground">{t('ok')}</p>
          )}
        </div>
      )}
    </div>
  );
}
