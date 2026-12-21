'use client';

import { useCallback, useId, useMemo, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { addDays, answerDidIt, clearSlips, isSlipsPlan, logSlips, answerDidNot, dayLogState, didItBox, pendingAsks, UNLOGGED_ASK_DAYS, updatePlan, type LocalDate, type Plan } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDigits } from '@/lib/format/digits';
import { formatGregorian } from '@/lib/practice/format';
import { limitOptions } from '@/lib/practice/limits';
import { updateStore } from '@/lib/practice/local-store';
import { habitOf } from '@/lib/practice/plans';
import type { WirdContext } from '../../hooks/useWirdContext';
import { CheckControl, SlipCounter } from '../hub/AgendaRows';
import { usePlanWords } from '../plan-words';

/**
 * «املأ الأيام الفائتة» (owner round 8, in place of the «هل فعلتها؟» card): one button, shown while a recent asked day of
 * a habit has no log, opens a dialog listing those days, newest first, each with one «فعلتها» box (owner 2026-12-21):
 * ticking logs the day's amount, unticking marks «لم أفعل» (a corrected 0, synced). An answered row stays while the
 * dialog is open, so a wrong tick can be undone. Until filled the day counts as «لم تتم»; after
 * {@link UNLOGGED_ASK_DAYS} days it cannot be filled.
 */
export function AsksCard({ context }: { context: WirdContext }) {
  const t = useTranslations('practice.asks');
  const { snapshot, today, habits, planDays } = context;
  const { store } = snapshot;
  const [isOpen, setIsOpen] = useState(false);
  const [answered, setAnswered] = useState<{ planId: string; date: LocalDate }[]>([]);
  const isPeriodicAct = useMemo(() => limitOptions(habits).isPeriodicAct, [habits]);
  const unanswered = useMemo(() => pendingAsks(store, today, { ...planDays, isPeriodicAct }).length, [store, today, planDays, isPeriodicAct]);
  const asks = useMemo(() => pendingAsks(store, today, { ...planDays, isPeriodicAct, keep: answered }), [store, today, planDays, isPeriodicAct, answered]);
  const handleAnswered = useCallback((planId: string, date: LocalDate) => {
    setAnswered((rows) => (rows.some((r) => r.planId === planId && r.date === date) ? rows : [...rows, { planId, date }]));
  }, []);
  const handleOpenChange = useCallback((open: boolean) => {
    setIsOpen(open);
    if (!open) setAnswered([]);
  }, []);
  if (asks.length === 0 && !isOpen) return null;
  return (
    <>
      <Button variant="outline" tone="primary" className="self-start" icon={<CalendarClock aria-hidden />} onClick={() => setIsOpen(true)}>
        {unanswered > 0 ? t('openCount', { n: formatDigits(unanswered) }) : t('open')}
      </Button>
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="flex max-h-[min(40rem,calc(100dvh-3rem))] flex-col gap-4 sm:max-w-lg">
          <DialogHeader className="pe-8">
            <DialogTitle className="leading-8">{t('title')}</DialogTitle>
            <DialogDescription className="leading-7">{t('lead', { days: formatDigits(UNLOGGED_ASK_DAYS) })}</DialogDescription>
          </DialogHeader>
          <ul className="-mx-1 flex min-h-0 flex-1 flex-col divide-y divide-border overflow-y-auto px-1">
            {asks.map((ask) => {
              const plan = store.plans.find((p) => p.id === ask.planId);
              return plan ? <AskRow key={`${ask.planId}-${ask.date}`} plan={plan} date={ask.date} context={context} onAnswered={handleAnswered} /> : null;
            })}
          </ul>
          {asks.length === 0 ? <p className="text-sm leading-7 text-muted-foreground">{t('allFilled')}</p> : null}
          <Button variant="outline" tone="neutral" onClick={() => handleOpenChange(false)}>
            {t('close')}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface IAskRowProps {
  plan: Plan;
  date: LocalDate;
  context: WirdContext;
  onAnswered: (planId: string, date: LocalDate) => void;
}

function AskRow({ plan, date, context, onAnswered }: IAskRowProps) {
  const t = useTranslations('practice.asks');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const detailId = useId();
  const { today, habits, planDays, snapshot } = context;
  const words = usePlanWords(plan, habitOf(plan, habits));
  const when = date === addDays(today, -1) ? t('yesterday') : formatGregorian(date, locale, true);
  const box = didItBox(dayLogState(snapshot.store, plan, date, today, planDays), date, today);
  const slipsPlan = isSlipsPlan(plan);
  const handleSlips = useCallback(
    (slips: number | null) => {
      updateStore((s) => updatePlan(s, plan.id, (p) => (slips === null ? clearSlips(p, date) : logSlips(p, date, slips, today))));
      onAnswered(plan.id, date);
    },
    [plan.id, date, today, onAnswered],
  );
  const handleToggle = useCallback(() => {
    if (slipsPlan) {
      handleSlips(plan.slips?.[date] !== undefined ? null : 0);
      return;
    }
    const did = box !== true;
    updateStore((s) => updatePlan(s, plan.id, (p) => (did ? answerDidIt(s, p, date, today) : answerDidNot(p, date, today))));
    onAnswered(plan.id, date);
    toast.success(t(did ? 'savedDid' : 'savedDidNot'));
  }, [box, plan.id, plan.slips, date, today, onAnswered, slipsPlan, handleSlips, t]);
  if (box === null) return null;
  const slips = plan.slips?.[date];
  return (
    <li className="flex items-center gap-2 py-1">
      <CheckControl label={slipsPlan ? t(slips ? 'entered' : 'noSlip') : t('did')} state={slipsPlan ? slips !== undefined : box} detailId={detailId} isEnabled onToggle={handleToggle} />
      <p id={detailId} className="min-w-0 text-base leading-7">
        <span className="font-medium" lang={words.titleLang}>
          {words.title}
        </span>
        <span className="text-sm text-muted-foreground"> · {when}</span>
      </p>
      {slipsPlan ? (
        <span className="ms-auto">
          <SlipCounter slips={slips} title={words.title} onCount={handleSlips} />
        </span>
      ) : null}
    </li>
  );
}
