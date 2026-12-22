'use client';

import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  firstMilestone,
  isSlipsPlan,
  lastMilestone,
  methodConfig,
  milestoneNews,
  RELAPSE_REASONS,
  relapseChoices,
  restartRun,
  runStatus,
  updatePlan,
  type Plan,
  type RelapseReason,
  type RunStatus,
} from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDigits } from '@/lib/format/digits';
import { updateStore } from '@/lib/practice/local-store';
import { habitOf } from '@/lib/practice/plans';
import type { WirdContext } from '../../hooks/useWirdContext';
import { usePlanWords } from '../plan-words';
import { ChoiceChips } from '../steps/Chips';

interface MethodNotice {
  plan: Plan;
  status: RunStatus;
  /** A milestone reached in the last days (30, 70, 90…), or null. */
  milestone: number | null;
}

/**
 * «منهجية الزلّات» on «اليوم»: a habit that relapsed asks to start a new count (the reason, and a lighter amount);
 * a milestone reached this week is said once in a quiet line; many «القدر الأدنى» days this month get a gentle word.
 */
export function MethodNotices({ context }: { context: WirdContext }) {
  const { snapshot, today, planDays } = context;
  const { store } = snapshot;
  const notices = useMemo(
    () =>
      store.plans.flatMap((plan): MethodNotice[] => {
        const status = runStatus(store, plan, today, planDays);
        if (!status) return [];
        const milestone = milestoneNews(status, today);
        return status.relapse || milestone !== null || status.manyMinimumDays ? [{ plan, status, milestone }] : [];
      }),
    [store, today, planDays],
  );
  if (notices.length === 0) return null;
  return (
    <ul className="flex flex-col gap-3">
      {notices.map((notice) => (
        <NoticeCard key={notice.plan.id} notice={notice} context={context} />
      ))}
    </ul>
  );
}

function NoticeCard({ notice, context }: { notice: MethodNotice; context: WirdContext }) {
  const t = useTranslations('practice.method');
  const words = usePlanWords(notice.plan, habitOf(notice.plan, context.habits));
  const { status, milestone } = notice;
  const config = methodConfig();
  const milestoneKey = milestone === lastMilestone(config) ? 'last' : milestone === firstMilestone(config) ? 'first' : 'middle';
  const milestoneText = milestone === null ? null : t(`milestone.${milestoneKey}`, { n: formatDigits(milestone) });
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-sm text-muted-foreground" lang={words.titleLang}>
        {words.title}
      </p>
      {status.relapse ? (
        <>
          <p className="text-base leading-8">{t(`relapse.${status.relapse.cause}`, { n: formatDigits(config.consecutiveSlips), count: config.consecutiveSlips })}</p>
          <RelapseDialog plan={notice.plan} title={words.title} context={context} />
        </>
      ) : milestoneText ? (
        <p className="text-base leading-8">{milestoneText}</p>
      ) : (
        <p className="text-base leading-8">{t('manyMinimum', { n: formatDigits(status.window.minimumDays) })}</p>
      )}
    </li>
  );
}

const KEEP = 'keep';

function RelapseDialog({ plan, title, context }: { plan: Plan; title: string; context: WirdContext }) {
  const t = useTranslations('practice.method.relapse');
  const habit = habitOf(plan, context.habits);
  const words = usePlanWords(plan, habit);
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState<RelapseReason | null>(null);
  // A sin that wrongs people keeps the target 0: no easier one is offered (round 9, م1).
  const slipCategory = habit?.slips?.category;
  const choices = useMemo(() => relapseChoices(plan, undefined, slipCategory), [plan, slipCategory]);
  const [lighter, setLighter] = useState<string>(KEEP);
  const sin = isSlipsPlan(plan);
  const label = (n: number) => (sin ? t('targetOption', { n: formatDigits(n) }) : words.amount(n));
  const keepLabel = sin ? t('keepTarget', { n: formatDigits(plan.method?.target ?? 0) }) : t('keepAmount', { amount: words.amount(plan.amount) });

  function handleStart() {
    const chosen = lighter === KEEP ? undefined : Number(lighter);
    updateStore((s) =>
      updatePlan(s, plan.id, (p) =>
        restartRun(p, context.today, {
          cause: 'relapse',
          ...(reason ? { reason } : {}),
          ...(chosen === undefined ? {} : sin ? { target: chosen } : { amount: chosen }),
        }),
      ),
    );
    setIsOpen(false);
    toast.success(t('started'));
  }

  return (
    <>
      <Button variant="outline" className="self-start" icon={<RotateCcw aria-hidden />} onClick={() => setIsOpen(true)}>
        {t('open')}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="flex max-h-[min(40rem,calc(100dvh-3rem))] flex-col gap-4 overflow-y-auto sm:max-w-lg">
          <DialogHeader className="pe-8">
            <DialogTitle className="leading-8">{t('title', { title })}</DialogTitle>
            <DialogDescription className="leading-7">{t('lead')}</DialogDescription>
          </DialogHeader>
          <ChoiceChips
            legend={t('reason')}
            options={RELAPSE_REASONS.map((r) => ({ value: r, label: t(`reasons.${r}`) }))}
            value={reason}
            onChange={setReason}
          />
          {choices.length > 0 && (
            <ChoiceChips
              legend={sin ? t('lighterTarget') : t('lighterAmount')}
              options={[{ value: KEEP, label: keepLabel }, ...choices.map((n) => ({ value: String(n), label: label(n) }))]}
              value={lighter}
              onChange={setLighter}
            />
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" tone="neutral" onClick={() => setIsOpen(false)}>
              {t('later')}
            </Button>
            <Button onClick={handleStart}>
              {t('start')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
