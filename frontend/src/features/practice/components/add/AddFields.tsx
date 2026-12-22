'use client';

import { useId } from 'react';
import { ChevronRight, CircleAlert, CircleCheck, Lightbulb, Search, TriangleAlert } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  anchorLabel,
  cleanCustomHabitTitle,
  CUSTOM_HABIT_KEY,
  LADDER,
  isPrayerAnchor,
  MAX_LOOP_TEXT,
  orderedSlots,
  slotChoices,
  SELF_MESSAGE_MAX_LENGTH,
  SELF_MESSAGES_MAX,
  type CustomHabitUnit,
} from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatDigits } from '@/lib/format/digits';
import { normalizeArabicText } from '@/lib/texts/quote-text';
import type { Distance } from '@/lib/practice/plans';
import type { PracticeHabit } from '@/lib/types/practice';
import { useMinutesText } from '../../hooks/useMinutesText';
import { useClockText } from '../TimeField';
import { ChoiceChips, ToggleChip } from '../steps/Chips';
import { FreeMinutesField } from './FreeMinutesField';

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

/**
 * The tips of «القدر» as one list under a bulb (owner round 8, W10): forming the habit over doing a lot, then the very
 * small start, or for one already near the habit, building on what they have.
 */
export function AmountTips({ near }: { near: boolean }) {
  const t = useTranslations('practice.addFlow');
  const tStrategy = useTranslations('practice.strategies');
  const tips = [t('tips.formation'), near ? t('nearNote.idea') : tStrategy('items.start-tiny.idea')];
  return (
    <div className="flex items-start gap-3 rounded-xl border-s-2 border-primary bg-secondary/60 px-4 py-3">
      <Lightbulb aria-hidden className="mt-1.5 size-4 shrink-0 text-primary-text" />
      <ul aria-label={t('tips.label')} className="flex list-disc flex-col gap-1 ps-4 text-sm leading-7 marker:text-primary-text">
        {tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
    </div>
  );
}

interface HabitChoicesProps {
  habits: readonly PracticeHabit[];
  value: string;
  onChange: (key: string) => void;
  /** The search text: kept by the parent, so «إضافة أخرى» beside the title opens on it. */
  query: string;
  onQuery: (query: string) => void;
  error?: string;
  /** The muted line under a habit's name; its time hint when absent. */
  detail?: (habit: PracticeHabit) => string | undefined;
  /** The habit the member named with «إضافة أخرى» ({@link OwnHabitDialog}), shown as the first card once named. */
  own?: { title: string; unit: CustomHabitUnit };
}

/**
 * «العادة»: the habits not added yet, one card each (a radio group: the arrow keys move the choice). One search field
 * above the whole list (owner 2026-12-21) filters as the member types: the written habits first, then «سائر الطاعات»
 * (owner round 7, `PracticeHabit.generic`). «إضافة أخرى» sits beside the step's title (owner round 8, W6); a habit
 * named there is the first card, chosen.
 */
export function HabitChoices({ habits, value, onChange, query, onQuery, error, detail, own }: HabitChoicesProps) {
  const t = useTranslations('practice.onboarding');
  const tDeeds = useTranslations('goodDeeds');
  const tOwn = useTranslations('practice.addFlow.own');
  const english = useLocale() === 'en';
  const errorId = useId();
  const deedsId = useId();
  const comparable = (text: string) => (english ? text.toLowerCase() : normalizeArabicText(text));
  const needle = comparable(query.trim());
  const matches = (h: PracticeHabit) => needle === '' || comparable(english ? h.titleEn : h.titleAr).includes(needle);
  const written = habits.filter((h) => !h.generic && matches(h));
  const fromDeeds = habits.filter((h) => h.generic && matches(h));
  const ownTitle = own ? cleanCustomHabitTitle(own.title) : null;
  const card = (h: PracticeHabit) => (
    <HabitCard
      key={h.key}
      title={english ? h.titleEn : h.titleAr}
      detail={detail ? detail(h) : english ? h.timeHintEn : h.timeHintAr}
      checked={value === h.key}
      onChoose={() => onChange(h.key)}
    />
  );
  return (
    <fieldset className="flex flex-col gap-4" aria-describedby={error ? errorId : undefined}>
      <legend className="sr-only">{t('what.title')}</legend>
      <label className="search-field">
        <Search aria-hidden />
        {/* Enter filters; it does not submit the step. */}
        <input
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          onKeyDown={(event) => (event.key === 'Enter' ? event.preventDefault() : undefined)}
          placeholder={tDeeds('searchPlaceholder')}
          aria-label={tDeeds('searchPlaceholder')}
          autoComplete="off"
        />
      </label>
      {ownTitle && own ? (
        <ul className={CARD_GRID}>
          <HabitCard
            title={ownTitle}
            detail={tOwn('chosenHint', { unit: tOwn(own.unit) })}
            checked={value === CUSTOM_HABIT_KEY}
            onChoose={() => onChange(CUSTOM_HABIT_KEY)}
          />
        </ul>
      ) : null}
      {written.length > 0 ? <ul className={CARD_GRID}>{written.map(card)}</ul> : null}
      {fromDeeds.length > 0 ? (
        <section aria-labelledby={deedsId} className="flex flex-col gap-3">
          <h3 id={deedsId} className="text-lg font-medium">
            {tDeeds('indexHeading')}
          </h3>
          <ul className={CARD_GRID}>{fromDeeds.map(card)}</ul>
        </section>
      ) : null}
      {written.length === 0 && fromDeeds.length === 0 ? (
        <p className="text-sm text-muted-foreground" role="status">
          {own ? tOwn('noMatch') : tDeeds('noResults')}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** One grid for every choice card, so the written habits, «سائر الطاعات» and the member's own line up. */
const CARD_GRID = 'grid gap-3 sm:grid-cols-2';

interface HabitCardProps {
  title: string;
  detail: string | undefined;
  checked: boolean;
  onChoose: () => void;
}

function HabitCard({ title, detail, checked, onChoose }: HabitCardProps) {
  return (
    <li>
      <label className="flex h-full min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 has-[:checked]:border-primary has-[:checked]:bg-secondary/40 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring">
        <input type="radio" name="habit" className="mt-1.5 size-4 shrink-0 accent-primary" checked={checked} onChange={onChoose} />
        <span className="flex flex-col gap-1">
          <span className="text-base font-medium" dir="auto">
            {title}
          </span>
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
  return (
    <>
      {sameStart ? null : (
        <ChoiceChips legend={tSetup('distanceQuestion')} hideLegend options={DISTANCES.map((d) => ({ value: d, label: tSetup(d) }))} value={distance} onChange={onDistance} />
      )}
      <p className="next-step !mt-0" role="status">
        {tAdd(sameStart ? 'startAmountSame' : distance === 'near' ? 'startAmountNear' : 'startAmount', { amount: startLabel })}
      </p>
      {/* قدرٌ لا ينقص عن واحد لا يُسأل عن أدناه. */}
      {startAmount > 1 ? <MinimumSelect amount={startAmount} amountLabel={amountLabel} minimum={minimum} onMinimum={onMinimum} /> : null}
    </>
  );
}

interface MinimumSelectProps {
  amount: number;
  amountLabel: (n: number) => string;
  minimum: number;
  onMinimum: (n: number) => void;
}

/** «القدر الأدنى»: from one up to the daily amount. */
function MinimumSelect({ amount, amountLabel, minimum, onMinimum }: MinimumSelectProps) {
  const tAdd = useTranslations('practice.addFlow');
  const minimumId = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={minimumId} className="text-base font-medium">
        {tAdd('minimum')}
      </label>
      <Select value={String(minimum)} onValueChange={(v) => onMinimum(Number(v))}>
        <SelectTrigger id={minimumId} className="h-11 w-52" aria-describedby={`${minimumId}-hint`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Array.from({ length: amount }, (_, i) => i + 1).map((n) => (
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
  );
}

/** «لا أفعلها الآن» and the ladder's steps up to `cap`: what «عددك الآن» and «هدفك» offer for an act of worship. */
function ladderUpTo(cap: number, withZero: boolean): number[] {
  const steps = LADDER.filter((n) => n <= cap);
  return withZero ? [0, ...steps] : steps;
}

interface WorshipTargetFieldsProps {
  current: number;
  onCurrent: (n: number) => void;
  target: number;
  onTarget: (n: number) => void;
  /** The habit's ceiling, when it has one. */
  cap: number;
  amountLabel: (n: number) => string;
  minimum: number;
  onMinimum: (n: number) => void;
}

/** «منهجية الزلّات» for an act of worship: «عددك الآن» and «هدفك» (his own choice), then «القدر الأدنى». */
export function WorshipTargetFields({ current, onCurrent, target, onTarget, cap, amountLabel, minimum, onMinimum }: WorshipTargetFieldsProps) {
  const t = useTranslations('practice.addFlow.method');
  const currentId = useId();
  const targetId = useId();
  return (
    <>
      <div className="flex flex-col gap-1">
        <label htmlFor={currentId} className="text-base font-medium">
          {t('currentWorship')}
        </label>
        <Select value={String(current)} onValueChange={(v) => onCurrent(Number(v))}>
          <SelectTrigger id={currentId} className="h-11 w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ladderUpTo(cap, true).map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n === 0 ? t('none') : amountLabel(n)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={targetId} className="text-base font-medium">
          {t('targetWorship')}
        </label>
        <Select value={String(target)} onValueChange={(v) => onTarget(Number(v))}>
          <SelectTrigger id={targetId} className="h-11 w-52" aria-describedby={`${targetId}-hint`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ladderUpTo(cap, false).map((n) => (
              <SelectItem key={n} value={String(n)}>
                {amountLabel(n)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p id={`${targetId}-hint`} className="text-sm leading-7 text-muted-foreground">
          {t('targetWorshipHint')}
        </p>
      </div>
      {target > 1 ? <MinimumSelect amount={target} amountLabel={amountLabel} minimum={minimum} onMinimum={onMinimum} /> : null}
    </>
  );
}

interface CountFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
}

/** A whole number typed in either digits (Arabic digits are read as Western). */
function CountField({ label, value, onChange, hint, error }: CountFieldProps) {
  const id = useId();
  const described = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-base font-medium">
        {label}
      </label>
      <Input
        id={id}
        inputMode="numeric"
        maxLength={3}
        value={value}
        className="h-11 w-28"
        aria-describedby={described || undefined}
        aria-invalid={error ? true : undefined}
        onChange={(e) => onChange(formatDigits(e.target.value).replace(/\D/g, ''))}
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-sm leading-7 text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface SlipTargetFieldsProps {
  /** What one slip is in this habit («كذبة»). */
  slip: string;
  current: string;
  onCurrent: (value: string) => void;
  target: string;
  /** Absent for a sin that wrongs people: its target is 0 from the first day, and the count is for knowing only. */
  onTarget?: (value: string) => void;
  currentError?: string;
  targetError?: string;
}

/**
 * «منهجية الزلّات» for leaving a sin: how many times a day now, and the near target; the final goal is none at all and is
 * not asked. One line says that what is counted is what he did, not what crossed his mind.
 */
export function SlipTargetFields({ slip, current, onCurrent, target, onTarget, currentError, targetError }: SlipTargetFieldsProps) {
  const t = useTranslations('practice.addFlow.method');
  return (
    <>
      {/* A sin that wrongs people has no near target: its goal is none from the first day (round 9, م1). */}
      <p className="next-step !mt-0">{t(onTarget ? 'goal' : 'goalIbad')}</p>
      <p className="text-base leading-7">{t('slipIs', { slip })}</p>
      <CountField label={t('currentSlips')} value={current} onChange={onCurrent} hint={t('actsNotThoughts')} error={currentError} />
      {onTarget && <CountField label={t('targetSlips')} value={target} onChange={onTarget} hint={t('targetSlipsHint')} error={targetError} />}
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
export function useSlotsText(): (slots: readonly string[], beforePrayer?: boolean) => string {
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const clockText = useClockText();
  // In the order they ring (as they are saved); «قبل الفجر» for a habit reminded before its prayer.
  return (slots, beforePrayer) =>
    slotChoices(orderedSlots(slots))
      .map((s) => (isPrayerAnchor(s) ? anchorLabel(s, locale, beforePrayer) : clockText(s)))
      .join(locale === 'ar' ? '، ' : ', ');
}

export interface ReviewRow<S extends string> {
  label: string;
  value: string;
  /** The step the row opens; none when the flow skipped it (the row only reads). */
  step?: S;
}

/** What will be saved; a row with a step opens it («عدّل»). */
export function ReviewRows<S extends string>({ rows, onJump }: { rows: readonly ReviewRow<S>[]; onJump: (step: S) => void }) {
  const t = useTranslations('practice.addFlow.review');
  return (
    <ul className="flex flex-col divide-y divide-border border-y border-border">
      {rows.map((row) => {
        const { step } = row;
        const text = (
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm text-muted-foreground">{row.label}</span>
            <span className="text-base break-words" dir="auto">
              {row.value}
            </span>
          </span>
        );
        if (step === undefined) {
          return (
            <li key={row.label} className="flex min-h-14 items-center px-1 py-3">
              {text}
            </li>
          );
        }
        return (
        <li key={row.label}>
          <button
            type="button"
            onClick={() => onJump(step)}
            className="flex min-h-14 w-full items-center gap-3 rounded-lg px-1 py-3 text-start transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {text}
            <span className="text-sm text-primary-text">{t('edit')}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground rtl:-scale-x-100" />
          </button>
        </li>
        );
      })}
    </ul>
  );
}

interface EstimateFieldProps {
  /** What the member typed; null while the estimate is left as offered. */
  value: string | null;
  /** The catalog's estimate for the start amount, in minutes (at least one: practice-core `hasOwnTime`). */
  estimate: number;
  onChange: (value: string) => void;
  error?: string;
}

/**
 * «وقتها المتوقع» in «القدر» (owner 2026-12-21), only for a habit with a time of its own: filled with our estimate for
 * the start amount, to keep or change, with no line about the estimate (owner round 8, W1). Digits only, Arabic-Indic
 * ones folded to Western.
 */
export function EstimateField({ value, estimate, onChange, error }: EstimateFieldProps) {
  const t = useTranslations('practice.addFlow.estimate');
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-base font-medium">
        {t('label')}
      </label>
      <Input
        id={id}
        inputMode="numeric"
        maxLength={3}
        value={value ?? String(estimate)}
        className="h-11 w-28"
        aria-describedby={error ? `${id}-error` : undefined}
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

interface LoadCheckProps {
  /** Known (saved, or chosen here and saved with the habit), else null. */
  free: number | null;
  /** The free minutes are already saved: no question, only the result. */
  asked: boolean;
  onFree: (minutes: number) => void;
  /** The habits' minutes on the busiest day of the week, with this one added (practice-core `weekPeakLoad`). */
  load: number;
  /**
   * Opens «القدر», to lower the amount when the habits pass the free time. Left out when lowering this habit cannot help:
   * it takes no time of its own, or it has no «القدر» step.
   */
  onLower?: () => void;
}

/** Before the load line: within the free time, exactly at it, or over it (owner round 8 notes on #56). */
function LoadIcon({ load, free }: { load: number; free: number }) {
  const className = 'mt-1.5 size-4 shrink-0';
  if (load > free) return <TriangleAlert aria-hidden className={`${className} text-destructive`} />;
  if (load === free) return <CircleAlert aria-hidden className={`${className} text-foreground`} />;
  return <CircleCheck aria-hidden className={`${className} text-primary-text`} />;
}

/**
 * The load check of «المراجعة» (F-28 a; owner 2026-12-21): the free minutes asked once, with the first habit; then the
 * habits' time against them, with an icon for where they stand and a gentle note with «قلّل القدر» once they pass them.
 */
export function LoadCheck({ free, asked, onFree, load, onLower }: LoadCheckProps) {
  const t = useTranslations('practice.addFlow.load');
  const tSetup = useTranslations('practice.setup');
  const minutes = useMinutesText();
  return (
    <div className="flex flex-col gap-3">
      {asked ? null : (
        <>
          <FreeMinutesField label={tSetup('freeMinutesQuestion')} value={free} onChange={onFree} />
        </>
      )}
      {free === null ? null : (
        <div className="flex flex-col gap-2" role="status">
          <p className="flex items-start gap-2 text-sm leading-7">
            <LoadIcon load={load} free={free} />
            {t('line', { load: minutes(load), free: minutes(free) })}
          </p>
          {load > free ? (
            <div className="next-step !mt-0 flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="min-w-0 flex-1 basis-64">{onLower ? t('over') : t('overOthers')}</p>
              {onLower ? (
                <Button variant="outline" tone="primary" size="sm" onClick={onLower}>
                  {t('lower')}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
