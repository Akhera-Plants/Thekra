'use client';

import { useId, type ReactNode } from 'react';
import { Check, Minus, NotebookPen, Plus, Sparkles, Undo2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  showsInlineCounter,
  slipsCountKey,
  type HabitItem,
  type MakeUpOffer,
  type OccasionItem,
  type Plan,
  type ProgramItem,
  type Relative,
  type RelativeItem,
} from '@thekra/practice-core';
import { Link } from '@/i18n/navigation';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { Button } from '@/components/shared/kit/button';
import { formatDigits } from '@/lib/format/digits';
import { langOf } from '@/lib/practice/kinship';
import { setMomentSource } from '@/lib/practice/local-store';
import type { MissedDay } from '@/lib/practice/make-up';
import type { PracticeHabit, ScheduleBasis } from '@/lib/types/practice';
import { cn } from '@/lib/utils';
import { usePlanWords } from '../plan-words';
import { ChosenMakeUp, FixButton } from '../wird/FixDialog';
import { SlipReturnButton } from '../wird/MakeUpSection';

type Href = Parameters<typeof Link>[0]['href'];

interface RowShellProps {
  lead: ReactNode;
  href: Href;
  title: ReactNode;
  detail?: ReactNode;
  detailId?: string;
  isMuted?: boolean;
  undo?: ReactNode;
  /** At the line's end, outside the link (the inline counter of a counted habit). */
  trailing?: ReactNode;
  /** Marks the row for a coach-mark step (features/tour): the first habit row of «الكل» is one. */
  tourStep?: string;
}

/** One line of the day: the control (or icon) at the start, then a link to the item's own page. */
export function RowShell({ lead, href, title, detail, detailId, isMuted = false, undo, trailing, tourStep }: RowShellProps) {
  return (
    <li className="flex flex-col py-2" data-tour={tourStep}>
      <div className="flex items-center gap-2">
        {lead}
        <Link
          href={href}
          className="group flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-1.5 transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className={cn('text-base leading-7 font-medium break-words', isMuted && 'text-muted-foreground')}>{title}</span>
            {detail ? (
              <span id={detailId} className="text-sm leading-6 text-muted-foreground">
                {detail}
              </span>
            ) : null}
          </span>
          <DirectionalArrow className="size-4 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100" />
        </Link>
        {trailing}
      </div>
      {undo}
    </li>
  );
}

interface CheckControlProps {
  label: string;
  state: boolean | 'mixed';
  detailId: string;
  /** False on a future day or a day older than the logging window: the state is shown, not changed. */
  isEnabled: boolean;
  disabledNoteId?: string;
  onToggle: () => void;
}

/** A round checkbox, 44px target: empty, half (some amount logged) or filled with a check. */
export function CheckControl({ label, state, detailId, isEnabled, disabledNoteId, onToggle }: CheckControlProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state}
      aria-label={label}
      aria-describedby={[detailId, isEnabled ? null : disabledNoteId].filter(Boolean).join(' ') || undefined}
      aria-disabled={isEnabled ? undefined : true}
      onClick={isEnabled ? onToggle : undefined}
      className={cn(
        'group/check flex size-11 shrink-0 items-center justify-center rounded-full',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        isEnabled ? 'cursor-pointer' : 'cursor-not-allowed',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'flex size-7 items-center justify-center rounded-full border-2 transition-[background-color,border-color,transform] duration-150 ease-out',
          'group-active/check:scale-90 motion-reduce:group-active/check:scale-100',
          state === true && 'border-primary bg-primary text-primary-foreground',
          state === 'mixed' && 'border-primary bg-[linear-gradient(to_top,var(--primary)_50%,transparent_50%)]',
          state === false &&
            (isEnabled
              ? 'border-primary/60 group-hover/check:border-primary dark:border-ring/70 dark:group-hover/check:border-ring'
              : 'border-border'),
          !isEnabled && state !== false && 'opacity-60',
        )}
      >
        {state === true ? <Check className="size-4" strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

/** What the last quick action did to a row: «تراجع» puts back what was there before it. */
export type UndoKind = 'logged' | 'cleared';

function InlineUndo({ kind, onUndo }: { kind: UndoKind; onUndo: () => void }) {
  const t = useTranslations('practice.today');
  return (
    <p className="flex items-center gap-1 ps-[3.25rem] text-sm text-muted-foreground">
      {kind === 'cleared' ? t('unlogged') : t('logged')}
      <Button variant="ghost" tone="primary" size="sm" onClick={onUndo}>
        <Undo2 aria-hidden />
        {t('undo')}
      </Button>
    </p>
  );
}

export function IconLead({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-11 shrink-0 items-center justify-center rounded-full [&_svg]:size-[1.125rem]',
        'bg-muted text-muted-foreground',
      )}
    >
      {children}
    </span>
  );
}

interface HabitRowProps {
  item: HabitItem;
  plan: Plan;
  habit: PracticeHabit | undefined;
  isEnabled: boolean;
  disabledNoteId: string;
  undo: UndoKind | null;
  onToggle: () => void;
  onUndo: () => void;
  /** «أقل ما يمكن»: logs the heavy-day minimum (it counts for the streak); absent when nothing is left to add. */
  onMinimum?: () => void;
  /** The day holds the minimum but not the whole amount. */
  minimumMet?: boolean;
  /** Today, when the row is today's: «صلّحها» shows on a habit missed yesterday or twice in a row, or one that can still be made up. */
  today?: string;
  habits: ReadonlyMap<string, PracticeHabit>;
  /** The last missed day that may still be made up, or answered with another good deed. */
  missed?: MissedDay | null;
  /** Two asked days missed in a row: «صلّحها» offers one good deed (F-08 a). */
  makeUp?: MakeUpOffer | null;
  /** Round 6 (reference): a counted habit (pages, times…) logs one more from the row: «2 / 4 +». */
  onAddOne?: () => void;
  /** Under «سُجِّل · تراجع» right after a tick: «ترحيب حين تعود» or «نصّ في فضل العمل». */
  afterLog?: ReactNode;
}

export function HabitRow({ item, plan, habit, isEnabled, disabledNoteId, undo, onToggle, onUndo, onMinimum, minimumMet = false, today, habits, missed = null, makeUp = null, onAddOne, afterLog }: HabitRowProps) {
  const t = useTranslations('practice.hub.day');
  const tToday = useTranslations('practice.today');
  const tHeart = useTranslations('practice.heart');
  const words = usePlanWords(plan, habit);
  const detailId = useId();
  const detail = (
    <>
      {item.missedYesterday && item.minimum && item.done === 0 ? (
        <>
          {makeUp ? t('missedTwice') : t('missedYesterday')} · {t('required', { amount: words.amount(item.minimum) })}
        </>
      ) : (
        t('required', { amount: words.amount(item.required) })
      )}
      {minimumMet ? <> · {tHeart('minimumMet')}</> : item.done > 0 ? <> · {tToday('done', { amount: words.amount(item.done) })}</> : null}
    </>
  );
  const chosen = makeUp?.chosen && today && makeUp.chosen.date === today ? makeUp.chosen : null;
  const secondary = undo ? (
    <>
      <InlineUndo kind={undo} onUndo={onUndo} />
      {undo === 'logged' && afterLog ? <div className="ps-[3.25rem]">{afterLog}</div> : null}
    </>
  ) : chosen ? (
    <ChosenMakeUp deed={chosen} />
  ) : (missed || ((makeUp || item.missedYesterday) && !item.complete)) && isEnabled && today ? (
    <p className="ps-[3.25rem]">
      <FixButton
        plan={plan}
        title={words.title}
        today={today}
        offer={makeUp}
        missed={missed}
        habits={habits}
        onMinimum={onMinimum}
      />
    </p>
  ) : onMinimum && isEnabled ? (
    <p className="ps-[3.25rem]">
      <Button variant="outline" tone="primary" size="sm" onClick={onMinimum}>
        {tHeart('minimum')}
      </Button>
    </p>
  ) : null;
  return (
    <RowShell
      lead={
        <CheckControl
          label={words.title}
          state={item.complete ? true : item.done > 0 ? 'mixed' : false}
          detailId={detailId}
          isEnabled={isEnabled}
          disabledNoteId={disabledNoteId}
          onToggle={onToggle}
        />
      }
      href={`/practice/habits/${plan.id}`}
      title={
        <span lang={words.titleLang} dir={words.titleLang ? 'rtl' : undefined}>
          {words.title}
        </span>
      }
      detail={detail}
      detailId={detailId}
      isMuted={item.complete}
      undo={secondary}
      trailing={
        onAddOne && isEnabled && showsInlineCounter(plan, item.required, item.complete, habit?.rakah) ? (
          <InlineCounter done={item.done} required={item.required} label={tToday('addOne', { title: words.title })} onAdd={onAddOne} />
        ) : null
      }
      tourStep="today"
    />
  );
}

interface SlipsRowProps {
  item: HabitItem;
  plan: Plan;
  habit: PracticeHabit | undefined;
  /** The row's day. */
  date: string;
  isEnabled: boolean;
  disabledNoteId: string;
  /** «لم أزلّ اليوم» (0), or the count taken back when the day is entered. */
  onToggle: () => void;
  /** The day's count, one more or one less. */
  onCount: (slips: number) => void;
  /** Today, with the last day of a slip not yet answered with a good deed: «عُد بعمل صالح». */
  today?: string;
  habits: ReadonlyMap<string, PracticeHabit>;
  missed?: MissedDay | null;
}

/**
 * «منهجية الزلّات»: a habit of leaving a sin, entered by its count. The circle says «لم أزلّ» (0); «+» adds a slip as it
 * happens, so the evening only confirms. Over the near target the day is a slip day, said nowhere here: no blame on the row.
 */
export function SlipsRow({ item, plan, habit, date, isEnabled, disabledNoteId, onToggle, onCount, today, habits, missed = null }: SlipsRowProps) {
  const t = useTranslations('practice.hub.day.slips');
  const words = usePlanWords(plan, habit);
  const detailId = useId();
  const slips = plan.slips?.[date];
  const detail = useSlipsDetail(plan, slips);
  return (
    <RowShell
      lead={
        <CheckControl
          label={t(slips ? 'entered' : 'noSlip', { title: words.title })}
          state={slips !== undefined}
          detailId={detailId}
          isEnabled={isEnabled}
          disabledNoteId={disabledNoteId}
          onToggle={onToggle}
        />
      }
      href={`/practice/habits/${plan.id}`}
      title={
        <span lang={words.titleLang} dir={words.titleLang ? 'rtl' : undefined}>
          {words.title}
        </span>
      }
      detail={detail}
      detailId={detailId}
      isMuted={item.complete && slips === 0}
      undo={
        missed && today && isEnabled ? (
          <p className="ps-[3.25rem]">
            <SlipReturnButton plan={plan} title={words.title} missed={missed} habits={habits} today={today} />
          </p>
        ) : null
      }
      trailing={isEnabled ? <SlipCounter slips={slips} title={words.title} onCount={onCount} /> : null}
    />
  );
}

/** The line under a habit of slips: its target before the day is entered, then what was entered against it. */
export function useSlipsDetail(plan: Plan, slips: number | undefined): string {
  const t = useTranslations('practice.hub.day.slips');
  const target = plan.method?.target ?? 0;
  if (slips === undefined) return target === 0 ? t('targetZero') : t('target', { n: formatDigits(target) });
  if (slips === 0) return t('none');
  return t(slipsCountKey(slips, target), { n: formatDigits(slips), target: formatDigits(target) });
}

/** A day's count of slips: «+» adds one, «−» takes one back (shown once there is one). */
export function SlipCounter({ slips, title, onCount }: { slips: number | undefined; title: string; onCount: (slips: number) => void }) {
  const t = useTranslations('practice.hub.day.slips');
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {slips ? (
        <>
          <Button variant="outline" tone="neutral" size="sm" iconOnly icon={<Minus aria-hidden />} aria-label={t('remove')} onClick={() => onCount(slips - 1)} />
          <span className="min-w-5 text-center text-base font-medium tabular-nums" aria-hidden>
            {formatDigits(slips)}
          </span>
        </>
      ) : null}
      <Button variant="outline" size="sm" iconOnly icon={<Plus aria-hidden />} aria-label={t('add', { title })} onClick={() => onCount((slips ?? 0) + 1)} />
    </span>
  );
}

/** «2 / 4 +»: what is logged of a counted habit today, and one more. */
function InlineCounter({ done, required, label, onAdd }: { done: number; required: number; label: string; onAdd: () => void }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <span className="text-sm tabular-nums text-muted-foreground" aria-hidden>
        <span className="text-base font-medium text-foreground">{formatDigits(done)}</span> / {formatDigits(required)}
      </span>
      <Button variant="outline" tone="primary" size="sm" iconOnly icon={<Plus aria-hidden />} aria-label={label} onClick={onAdd} />
    </span>
  );
}

interface RelativeRowProps {
  item: RelativeItem;
  relative: Relative;
  isEnabled: boolean;
  disabledNoteId: string;
  undo: UndoKind | null;
  onToggle: () => void;
  onUndo: () => void;
}

export function RelativeRow({ item, relative, isEnabled, disabledNoteId, undo, onToggle, onUndo }: RelativeRowProps) {
  const t = useTranslations('practice.hub.day');
  const detailId = useId();
  const canToggle = isEnabled;
  const detail = item.done
    ? t('relativeDone')
    : item.overdueDays === 0
      ? t('relativeDue')
      : t('relativeOverdue', { count: item.overdueDays, n: formatDigits(item.overdueDays) });
  return (
    <RowShell
      lead={
        <CheckControl
          label={relative.name}
          state={item.done}
          detailId={detailId}
          isEnabled={canToggle}
          disabledNoteId={disabledNoteId}
          onToggle={onToggle}
        />
      }
      href="/practice/periodic"
      title={
        <>
          <bdi lang={langOf(relative.name)}>{relative.name}</bdi>
          {relative.relation ? (
            <span className="text-sm font-normal text-muted-foreground">
              {' · '}
              <bdi lang={langOf(relative.relation)}>{relative.relation}</bdi>
            </span>
          ) : null}
        </>
      }
      detail={detail}
      detailId={detailId}
      isMuted={item.done}
      undo={undo ? <InlineUndo kind={undo} onUndo={onUndo} /> : null}
    />
  );
}

interface OccasionRowProps {
  item: OccasionItem;
  basis: ScheduleBasis | undefined;
}

/** Today's sunnah occasion as one compact line above the list: its name, leading to its good deed. */
export function OccasionLine({ item, basis }: OccasionRowProps) {
  const t = useTranslations('practice.hub.day');
  const tCalendar = useTranslations('calendarPage');
  const locale = useLocale();
  return (
    <li className="flex items-start gap-2 text-sm leading-7">
      <Sparkles aria-hidden className="mt-1.5 size-4 shrink-0 text-intent-good-deed" />
      {/* The kind goes under the name, so a long name never pushes it into a column of its own (round 9, و39). */}
      <span className="flex min-w-0 flex-col">
        <Link href={`/good-deeds/${item.deed}`} className="text-link font-medium">
          {locale === 'en' ? item.titleEn : item.titleAr}
        </Link>
        <span className="text-muted-foreground">{basis === 'organizational' ? tCalendar('organizational') : t('occasion')}</span>
      </span>
    </li>
  );
}

interface ProgramRowProps {
  item: ProgramItem;
  isToday: boolean;
}

/** The sin program, generic on purpose: never its name, only whether this day has a check-in (roadmap §0.2). */
export function ProgramRow({ item, isToday }: ProgramRowProps) {
  const t = useTranslations('practice.hub.day');
  const tLeave = useTranslations('leaveSin');
  return (
    <RowShell
      lead={
        <IconLead>
          <NotebookPen />
        </IconLead>
      }
      href="/practice/leave-sin"
      title={tLeave('genericTitle')}
      detail={item.done ? t('programDone') : isToday ? t('programToday') : t('programOpen')}
      isMuted={item.done}
      undo={
        isToday ? (
          // «لحظة مجاهدة», quiet and generic: it names nothing, and opens the program in focus on this device.
          <Link
            href="/practice/leave-sin/moment"
            className="outline-button ms-[3.25rem] self-start px-3 text-sm"
            onClick={() => setMomentSource(null)}
          >
            {tLeave('moment.open')}
          </Link>
        ) : undefined
      }
    />
  );
}
