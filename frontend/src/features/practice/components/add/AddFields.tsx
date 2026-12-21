'use client';

import { useId, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  ANCHOR_LABELS,
  cleanCustomHabitTitle,
  CUSTOM_HABIT_KEY,
  isPrayerAnchor,
  MAX_LOOP_TEXT,
  orderedSlots,
  slotChoices,
  SELF_MESSAGE_MAX_LENGTH,
  SELF_MESSAGES_MAX,
  type CustomHabitUnit,
} from '@thekra/practice-core';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatDigits } from '@/lib/format/digits';
import { normalizeArabicText } from '@/lib/texts/quote-text';
import type { Distance } from '@/lib/practice/plans';
import type { PracticeHabit } from '@/lib/types/practice';
import { cn } from '@/lib/utils';
import { ChoiceChips, ToggleChip } from '../steps/Chips';
import { OwnHabitDialog } from './OwnHabitDialog';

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

interface OwnHabitChoice {
  /** The name given in the dialog ('' until then). */
  title: string;
  unit: CustomHabitUnit;
  onConfirm: (title: string, unit: CustomHabitUnit) => void;
}

interface HabitChoicesProps {
  habits: readonly PracticeHabit[];
  value: string;
  onChange: (key: string) => void;
  error?: string;
  /** The muted line under a habit's name; its time hint when absent. */
  detail?: (habit: PracticeHabit) => string | undefined;
  /** «إضافة أخرى» under the list: a habit the member names ({@link OwnHabitDialog}). */
  own?: OwnHabitChoice;
}

/**
 * «العادة»: the habits not added yet, one card each (a radio group: the arrow keys move the choice). One search field
 * above the whole list (owner 2026-12-21) filters as the member types: the written habits first, then «سائر الطاعات»
 * (owner round 7, `PracticeHabit.generic`). Under the list, «إضافة أخرى» names a habit that is not in it, starting from
 * the search text; once named, it is the first card, chosen.
 */
export function HabitChoices({ habits, value, onChange, error, detail, own }: HabitChoicesProps) {
  const t = useTranslations('practice.onboarding');
  const tDeeds = useTranslations('goodDeeds');
  const tOwn = useTranslations('practice.addFlow.own');
  const english = useLocale() === 'en';
  const errorId = useId();
  const deedsId = useId();
  const [query, setQuery] = useState('');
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
          onChange={(event) => setQuery(event.target.value)}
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
          {tDeeds('noResults')}
        </p>
      ) : null}
      {own ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted-foreground">{tOwn('notListed')}</span>
          <OwnHabitDialog initialName={query.trim() || own.title} initialUnit={own.unit} onConfirm={own.onConfirm} />
        </div>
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
}

/** «ما مدى قربك من هذه العادة الآن؟» → the very small start, then «القدر الأدنى». */
export function AmountFields({ distance, onDistance, startLabel, amountLabel, startAmount, minimum, onMinimum }: AmountFieldsProps) {
  const tSetup = useTranslations('practice.setup');
  const tAdd = useTranslations('practice.addFlow');
  const minimumId = useId();
  return (
    <>
      <ChoiceChips legend={tSetup('distanceQuestion')} hideLegend options={DISTANCES.map((d) => ({ value: d, label: tSetup(d) }))} value={distance} onChange={onDistance} />
      <p className="next-step !mt-0" role="status">
        {tAdd('startAmount', { amount: startLabel })}
      </p>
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

/** «كم دقيقة حرة لديك في اليوم؟»: a few choices (hours, in minutes). */
const FREE_CHOICES = ['30', '60', '90', '120', '180', '300'] as const;

interface LoadCheckProps {
  /** Known (saved, or chosen here and saved with the habit), else null. */
  free: number | null;
  /** The free minutes are already saved: no question, only the result. */
  asked: boolean;
  onFree: (minutes: number) => void;
  /** The day's habits in minutes, with this one added. */
  load: number;
  over: boolean;
}

/** The load check of «المراجعة» (F-28 a): the free minutes once, then whether the habits fit in them. */
export function LoadCheck({ free, asked, onFree, load, over }: LoadCheckProps) {
  const t = useTranslations('practice.addFlow.load');
  const tSetup = useTranslations('practice.setup');
  return (
    <div className="flex flex-col gap-3">
      {asked ? null : (
        <ChoiceChips
          legend={tSetup('freeMinutesQuestion')}
          options={FREE_CHOICES.map((m) => ({ value: m, label: t('minutes', { count: Number(m), n: formatDigits(m) }) }))}
          value={free === null ? null : (FREE_CHOICES.find((m) => Number(m) === free) ?? null)}
          onChange={(m) => onFree(Number(m))}
        />
      )}
      {free === null ? (
        <p className="text-sm leading-7 text-muted-foreground">{tSetup('freeMinutesHint')}</p>
      ) : (
        <div className="flex flex-col gap-2" role="status">
          <p className="text-sm leading-7">{t('line', { load: formatDigits(load), free: formatDigits(free) })}</p>
          <p className={cn(over ? 'next-step !mt-0' : 'text-sm leading-7 text-muted-foreground')}>{over ? tSetup('loadOver') : t('ok')}</p>
        </div>
      )}
    </div>
  );
}
