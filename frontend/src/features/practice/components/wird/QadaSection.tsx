'use client';

import { useId, useState, type ReactNode } from 'react';
import { CalendarCheck, Check, Pencil, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  FARD_LABELS,
  FARD_PRAYERS,
  logQada,
  QADA_OWED_MAX,
  QADA_PER_DAY_MAX,
  qadaLeftByPrayer,
  qadaPlanFromLeft,
  qadaProgress,
  setQadaPlan,
  splitAmongPrayers,
  validateQadaPlan,
  type FardPrayer,
  type QadaKey,
  type QadaPlan,
  type QadaProgress,
  type Store,
} from '@thekra/practice-core';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { Button } from '@/components/shared/kit/button';
import { TitleRow } from '@/components/shared/kit/title-row';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatDigits } from '@/lib/format/digits';
import { formatGregorianFrom } from '@/lib/practice/format';
import { updateStore } from '@/lib/practice/local-store';
import { cappedPace } from '@/lib/practice/qada';
import { cn } from '@/lib/utils';
import { QadaEstimate } from './QadaEstimate';

/**
 * «قضاء الفوائت» (round 6 §5, C-01a): inside «الفرائض». Synced with the account (practice-core `qada.ts`). Kind wording
 * only: what is done and what is left, never a count of failures.
 * Owner round 8: one counter per prayer, read under the ring (a prayer at 0 reads finished). «سجّل صلاة قضيتها» sits
 * beside «عدّل»: it asks which prayer when more than one is left, and lowers that prayer's counter (with «تراجع»).
 * Start and edit in one dialog with «احفظ»: what is left of each prayer, and the pace. An older plan's total, not yet
 * split, counts in the summary and is one choice of «سجّل صلاة قضيتها»; «عدّل» offers it split evenly.
 */
interface IQadaSectionProps {
  store: Store;
  today: string;
  /** 2 on «فرائضي», where it is one of the page's sections; 3 under the prayer rows of «الكل». */
  headingLevel?: 2 | 3;
}

export function QadaSection({ store, today, headingLevel = 3 }: IQadaSectionProps) {
  const t = useTranslations('practice.qada');
  const lang = useLocale() === 'en' ? 'en' : 'ar';
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const progress = qadaProgress(store, today);
  const plan = store.settings.qada;
  const headingId = useId();
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const dialog = <QadaDialog key={editing ? 'open' : 'closed'} open={editing} onOpenChange={setEditing} plan={plan ?? null} progress={progress} today={today} />;
  // Under 480px the buttons go under the title, so «Making up prayers» is not covered by them (round 9, ر3).
  const title = (action: ReactNode) => (
    <TitleRow action={action} className="max-[30rem]:flex-col max-[30rem]:items-start max-[30rem]:gap-2">
      <Heading id={headingId} className={headingLevel === 2 ? 'text-2xl font-medium' : 'text-lg font-medium'}>
        {t('title')}
      </Heading>
    </TitleRow>
  );

  if (!progress || !plan) {
    return (
      <section aria-labelledby={headingId} className="flex flex-col gap-2">
        {title(
          <Button variant="outline" tone="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setEditing(true)}>
            {t('start')}
          </Button>,
        )}
        <p className="text-sm leading-7 text-muted-foreground">{t('emptyLead')}</p>
        {dialog}
      </section>
    );
  }

  const done = progress.remaining === 0;
  const started = progress.doneTotal > 0;
  const pace = cappedPace(progress.perDay, progress.remaining + progress.today);
  const { left, unassigned } = qadaLeftByPrayer(progress);
  const counters = FARD_PRAYERS.filter((p) => plan.owed[p] > 0).map((p) => ({ key: p, name: FARD_LABELS[lang].prayers[p], left: left[p] }));
  const choices: { key: QadaKey; name: string; left: number }[] = [
    ...counters.filter((c) => c.left > 0),
    ...(unassigned > 0 ? [{ key: 'any' as const, name: t('anyPrayer'), left: unassigned }] : []),
  ];

  function log(key: QadaKey) {
    const change = (n: number) => updateStore((s) => logQada(s, { date: today, prayer: key, add: n, today }));
    change(1);
    setPicking(false);
    toast.success(t('logged'), { action: { label: t('undo'), onClick: () => change(-1) } });
  }

  function handleLogPress() {
    if (choices.length === 1) log(choices[0]!.key);
    else setPicking(true);
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      {title(
        <div className="flex flex-wrap justify-end gap-2 max-[30rem]:justify-start">
          {done ? null : (
            <Button variant="outline" tone="primary" size="sm" icon={<CalendarCheck aria-hidden />} onClick={handleLogPress}>
              {t('logButton')}
            </Button>
          )}
          <Button variant="outline" tone="primary" size="sm" icon={<Pencil aria-hidden />} onClick={() => setEditing(true)}>
            {t('edit')}
          </Button>
        </div>,
      )}
      <div className="flex flex-wrap items-center gap-5">
        {/* Nothing made up yet: no «0%» ring and no «قضيت 0» (و31); the remaining count says where it starts. */}
        {started ? (
          <QadaRing percent={progress.percent} label={t('ringLabel', { done: formatDigits(progress.doneTotal), total: formatDigits(progress.owedTotal) })} />
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm leading-7">
          {started ? (
            <p className="text-base font-medium" aria-live="polite">
              {t('doneOf', { done: formatDigits(progress.doneTotal), total: formatDigits(progress.owedTotal) })}
            </p>
          ) : null}
          {done ? (
            <p className="text-primary-text">{t('finished')}</p>
          ) : (
            <>
              <p className={started ? 'text-muted-foreground' : 'text-base font-medium'} aria-live={started ? undefined : 'polite'}>
                {t('remaining', { n: formatDigits(progress.remaining) })} · {t('pace', { n: formatDigits(pace) })}
                {progress.finishOn ? ` · ${t('finishOn', { date: formatGregorianFrom(progress.finishOn, today, lang) })}` : null}
              </p>
              {progress.today > 0 ? <p>{t('today', { n: formatDigits(progress.today), of: formatDigits(pace) })}</p> : null}
            </>
          )}
        </div>
      </div>
      {counters.length > 0 ? (
        <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm leading-7 sm:grid-cols-3" aria-label={t('countersLabel')}>
          {counters.map((c) => (
            <li key={c.key} className="flex items-center justify-between gap-2 border-b border-border py-1">
              <span>{c.name}</span>
              {c.left === 0 ? (
                <span className="inline-flex items-center gap-1 text-primary-text">
                  <Check aria-hidden className="size-4" />
                  {t('prayerDone')}
                </span>
              ) : (
                <span className="text-muted-foreground tabular-nums">{t('remaining', { n: formatDigits(c.left) })}</span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="flex max-h-[min(40rem,calc(100dvh-3rem))] flex-col gap-4 sm:max-w-md">
          <DialogHeader className="pe-8">
            <DialogTitle className="leading-8">{t('logButton')}</DialogTitle>
            <DialogDescription className="leading-7">{t('pickLead')}</DialogDescription>
          </DialogHeader>
          <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1">
            {choices.map((c) => (
              <Button key={c.key} variant="outline" tone="neutral" className="justify-between" onClick={() => log(c.key)}>
                <span>{c.name}</span>
                <span className="text-muted-foreground tabular-nums">{t('remaining', { n: formatDigits(c.left) })}</span>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      {dialog}
    </section>
  );
}

/** One digit more than QADA_OWED_MAX (10000) and then some: «1000000» stays whole and reads as too large. */
const QADA_INPUT_MAX_LENGTH = 7;
const SIZE = 112;
const STROKE = 10;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** The circular chart: the done share filled in the primary colour on the track; the percent in the middle (Western digits). */
export function QadaRing({ percent, label, className }: { percent: number; label: string; className?: string }) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div className={cn('relative flex size-28 shrink-0 items-center justify-center', className)} role="img" aria-label={label}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-muted" />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - clamped / 100)}
          className={cn('stroke-primary motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500', clamped === 0 && 'stroke-transparent')}
        />
      </svg>
      <span aria-hidden className="relative text-2xl font-medium tabular-nums">
        {formatDigits(clamped)}%
      </span>
    </div>
  );
}

interface IQadaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: QadaPlan | null;
  progress: QadaProgress | null;
  today: string;
}

/** Start or change the plan: what is left of each prayer, and the pace. «احذف خطة القضاء» keeps the logs (practice-core). */
function QadaDialog({ open, onOpenChange, plan, progress, today }: IQadaDialogProps) {
  const t = useTranslations('practice.qada');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(44rem,calc(100dvh-3rem))] flex-col gap-4 sm:max-w-lg">
        <DialogHeader className="pe-8">
          <DialogTitle className="leading-8">{plan ? t('editTitle') : t('startTitle')}</DialogTitle>
          <DialogDescription className="leading-7">{t('formLead')}</DialogDescription>
        </DialogHeader>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1">
          {open ? <QadaForm plan={plan} progress={plan ? progress : null} today={today} onDone={() => onOpenChange(false)} /> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

type TLeftText = Record<FardPrayer, string>;

const leftText = (left: Record<FardPrayer, number>): TLeftText =>
  Object.fromEntries(FARD_PRAYERS.map((k) => [k, left[k] > 0 ? String(left[k]) : ''])) as TLeftText;

/** What is left of each prayer; an older total not yet split is split evenly here, for the member to correct. */
function startingLeft(progress: QadaProgress | null): { values: TLeftText; split: number } {
  if (!progress) return { values: leftText(splitAmongPrayers(0)), split: 0 };
  const { left, unassigned } = qadaLeftByPrayer(progress);
  const share = splitAmongPrayers(unassigned);
  return { values: leftText(Object.fromEntries(FARD_PRAYERS.map((k) => [k, left[k] + share[k]])) as Record<FardPrayer, number>), split: unassigned };
}

function QadaForm({ plan, progress, today, onDone }: { plan: QadaPlan | null; progress: QadaProgress | null; today: string; onDone: () => void }) {
  const t = useTranslations('practice.qada');
  const lang = useLocale() === 'en' ? 'en' : 'ar';
  const [start] = useState(() => startingLeft(progress));
  const [values, setValues] = useState<TLeftText>(start.values);
  const [perDay, setPerDay] = useState(String(plan?.perDay ?? 5));
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [estimating, setEstimating] = useState(false);
  const num = (v: string) => {
    const text = formatDigits(v).trim();
    return text === '' ? 0 : /^\d+$/.test(text) ? Number(text) : Number.NaN;
  };
  const left = Object.fromEntries(FARD_PRAYERS.map((k) => [k, num(values[k])])) as Record<FardPrayer, number>;
  const leftTotal = FARD_PRAYERS.reduce((sum, k) => sum + (Number.isNaN(left[k]) ? 0 : left[k]), 0);
  // Once a count is typed, the pace is held at what is left to make up.
  const capped = leftTotal > 0 && num(perDay) > leftTotal;

  function applyEstimate(estimated: Record<QadaKey, number>) {
    const share = splitAmongPrayers(estimated.any);
    setValues(leftText(Object.fromEntries(FARD_PRAYERS.map((k) => [k, estimated[k] + share[k]])) as Record<FardPrayer, number>));
    setEstimating(false);
    setError(null);
  }

  function save() {
    const next = qadaPlanFromLeft(left, capped ? leftTotal : num(perDay), plan?.startedOn ?? today, progress);
    if (FARD_PRAYERS.some((k) => Number.isNaN(left[k])) || validateQadaPlan(next) !== null) {
      setError(t('formError', { max: formatDigits(QADA_OWED_MAX), perDayMax: formatDigits(QADA_PER_DAY_MAX) }));
      return;
    }
    updateStore((s) => setQadaPlan(s, next));
    toast.success(plan ? t('savedEdit') : t('saved'));
    onDone();
  }

  return (
    <div className="flex flex-col gap-5">
      {start.split > 0 ? (
        <p className="rounded-xl border border-border bg-card p-3 text-sm leading-7">{t('splitNote', { n: formatDigits(start.split) })}</p>
      ) : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{t('leftLegend')}</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {FARD_PRAYERS.map((p) => (
            <NumberField key={p} label={FARD_LABELS[lang].prayers[p]} value={values[p]} onChange={(v) => setValues((o) => ({ ...o, [p]: v }))} />
          ))}
        </div>
      </fieldset>
      {estimating ? (
        <QadaEstimate onUse={applyEstimate} onClose={() => setEstimating(false)} />
      ) : (
        <Button variant="outline" tone="primary" size="sm" className="self-start" onClick={() => setEstimating(true)}>
          {t('estimate.open')}
        </Button>
      )}
      <NumberField label={t('perDayLabel')} hint={t('perDayHint')} value={perDay} onChange={setPerDay} />
      {capped ? (
        <p className="text-sm leading-7 text-muted-foreground" aria-live="polite">
          {t('paceCapped', { n: formatDigits(leftTotal) })}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <ActionPair>
        <Button onClick={save}>{t('save')}</Button>
        <Button variant="outline" tone="neutral" onClick={onDone}>
          {t('cancel')}
        </Button>
      </ActionPair>
      {plan ? (
        confirming ? (
          <div role="alert" className="flex flex-col gap-2 rounded-xl border border-destructive/40 p-3">
            <p className="text-sm leading-7">{t('removeConfirmLead')}</p>
            <ActionPair>
              <Button
                tone="destructive"
                onClick={() => {
                  updateStore((s) => setQadaPlan(s, null));
                  toast.success(t('removed'));
                  onDone();
                }}
              >
                {t('removeConfirm')}
              </Button>
              <Button variant="outline" tone="neutral" onClick={() => setConfirming(false)}>
                {t('keep')}
              </Button>
            </ActionPair>
          </div>
        ) : (
          <Button variant="outline" tone="destructive" size="sm" className="self-start" onClick={() => setConfirming(true)}>
            {t('remove')}
          </Button>
        )
      ) : null}
    </div>
  );
}

function NumberField({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        // Room for a number past the limit, so it is refused with the limit's message instead of cut short (و42).
        maxLength={QADA_INPUT_MAX_LENGTH}
        className="h-11 tabular-nums"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-xs leading-6 text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
