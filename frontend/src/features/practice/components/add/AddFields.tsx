'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronRight, LockKeyhole, Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  ANCHOR_LABELS,
  CUSTOM_HABIT_TITLE_MAX,
  CUSTOM_HABIT_UNITS,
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
import { Link } from '@/i18n/navigation';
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
  /** «عادة ليست في القائمة», after the list; gets the search text (a name to start from). */
  renderOwn?: (query: string) => ReactNode;
}

/**
 * «العادة»: the habits not added yet, one card each (a radio group: the arrow keys move the choice). The written habits
 * first; then, under «سائر الطاعات», every other good deed (owner round 7, `PracticeHabit.generic`) with a search field.
 */
export function HabitChoices({ habits, value, onChange, error, detail, renderOwn }: HabitChoicesProps) {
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
      {renderOwn?.(query.trim())}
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

const LEAVE_SIN_HREF = '/practice/leave-sin';

interface OwnHabitFieldsProps {
  checked: boolean;
  /** The search text: offered as the name in one tap. */
  query: string;
  name: string;
  unit: CustomHabitUnit;
  /** Chooses «عادة ليست في القائمة»; with a name, it fills the name too. */
  onChoose: (name?: string) => void;
  onName: (name: string) => void;
  onUnit: (unit: CustomHabitUnit) => void;
  error?: string;
}

/**
 * «عادة ليست في القائمة» (owner 2026-12-19): one more card in the radio group of «العادة». Chosen, it asks only the name
 * and how the habit is tracked (times or minutes); every later step is the catalog habit's. The name syncs in clear like
 * any plan, so a line sends a sin to «تخفَّف», where the name is encrypted.
 */
export function OwnHabitFields({ checked, query, name, unit, onChoose, onName, onUnit, error }: OwnHabitFieldsProps) {
  const t = useTranslations('practice.addFlow.own');
  const nameId = useId();
  const offerQuery = !checked && query !== '';
  return (
    <section className="mt-4 flex flex-col gap-3" aria-label={t('option')}>
      <ul className="grid gap-3">
        <li>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-dashed border-border bg-card p-4 has-[:checked]:border-solid has-[:checked]:border-primary has-[:checked]:bg-secondary/40 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring">
            <input type="radio" name="habit" className="mt-1.5 size-4 shrink-0 accent-primary" checked={checked} onChange={() => onChoose()} />
            <span className="flex flex-col gap-1">
              <span className="text-lg font-medium">{t('option')}</span>
              <span className="text-sm text-muted-foreground">{t('optionHint')}</span>
            </span>
          </label>
        </li>
      </ul>
      {offerQuery ? (
        <Button variant="outline" size="sm" className="self-start" onClick={() => onChoose(query)}>
          <bdi>{t('useSearch', { name: query })}</bdi>
        </Button>
      ) : null}
      {checked ? (
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-col gap-1">
            <label htmlFor={nameId} className="text-base font-medium">
              {t('nameLabel')}
            </label>
            <Input
              id={nameId}
              value={name}
              maxLength={CUSTOM_HABIT_TITLE_MAX}
              placeholder={t('namePlaceholder')}
              className="h-11"
              dir="auto"
              autoComplete="off"
              aria-invalid={error ? true : undefined}
              aria-describedby={`${nameId}-hint`}
              onChange={(e) => onName(e.target.value)}
            />
            <p id={`${nameId}-hint`} className="text-xs text-muted-foreground">
              {t('limit', { max: formatDigits(CUSTOM_HABIT_TITLE_MAX) })}
            </p>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
          <ChoiceChips legend={t('unitLegend')} options={CUSTOM_HABIT_UNITS.map((u) => ({ value: u, label: t(u) }))} value={unit} onChange={onUnit} />
          <p className="flex items-start gap-2 text-sm leading-7 text-muted-foreground">
            <LockKeyhole aria-hidden className="mt-1.5 size-4 shrink-0 text-primary-text" />
            <span>
              {t('sinNote')}{' '}
              <Link href={LEAVE_SIN_HREF} className="whitespace-nowrap font-medium text-primary-text underline underline-offset-4">
                {t('sinLink')}
              </Link>
            </span>
          </p>
        </div>
      ) : null}
    </section>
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
