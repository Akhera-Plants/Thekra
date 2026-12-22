'use client';

import { useCallback, useId, useMemo, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  addDays,
  answerDidIt,
  answerDidNot,
  clearSlips,
  dayLogState,
  didItBox,
  isPeopleRight,
  isSlipsPlan,
  logSlips,
  methodConfig,
  unloggedDays,
  updatePlan,
  type LocalDate,
  type Plan,
  type UnloggedDay,
} from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDigits } from '@/lib/format/digits';
import { formatGregorian } from '@/lib/practice/format';
import { limitOptions } from '@/lib/practice/limits';
import { updateStore } from '@/lib/practice/local-store';
import { habitOf } from '@/lib/practice/plans';
import type { WirdContext } from '../../hooks/useWirdContext';
import { CheckControl, SlipCounter } from '../hub/AgendaRows';
import { RightDayChoice } from '../wird/PeopleRight';
import { usePlanWords } from '../plan-words';

/**
 * «املأ الأيام الفائتة» (owner round 8, in place of the «هل فعلتها؟» card): while a recent asked day of a habit has no
 * log, the day whose time ends soonest with the days left to log it (owner, round 10), and one button that opens a
 * dialog listing those days, that one first, each habit with one «فعلتها» box (owner 2026-12-21):
 * ticking logs the day's amount, unticking marks «لم أفعل» (a corrected 0, synced). An answered row stays while the
 * dialog is open, so a wrong tick can be undone. Until filled the day counts as «لم تتم»; after
 * the method's `graceDays` it cannot be filled.
 */
export function AsksCard({ context }: { context: WirdContext }) {
  const t = useTranslations('practice.asks');
  const { snapshot, today, habits, planDays } = context;
  const { store } = snapshot;
  const [isOpen, setIsOpen] = useState(false);
  const [answered, setAnswered] = useState<{ planId: string; date: LocalDate }[]>([]);
  const isPeriodicAct = useMemo(() => limitOptions(habits).isPeriodicAct, [habits]);
  const unlogged = useMemo(() => unloggedDays(store, today, { ...planDays, isPeriodicAct }), [store, today, planDays, isPeriodicAct]);
  const listed = useMemo(() => unloggedDays(store, today, { ...planDays, isPeriodicAct, keep: answered }), [store, today, planDays, isPeriodicAct, answered]);
  const { graceDays } = methodConfig();
  const [soonest] = unlogged;
  const handleAnswered = useCallback((planId: string, date: LocalDate) => {
    setAnswered((rows) => (rows.some((r) => r.planId === planId && r.date === date) ? rows : [...rows, { planId, date }]));
  }, []);
  const handleOpenChange = useCallback((open: boolean) => {
    setIsOpen(open);
    if (!open) setAnswered([]);
  }, []);
  if (listed.length === 0 && !isOpen) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      {soonest ? <UnloggedLine day={soonest} today={today} /> : null}
      <Button variant="outline" tone="primary" icon={<CalendarClock aria-hidden />} onClick={() => setIsOpen(true)}>
        {unlogged.length > 0 ? t('openCount', { n: formatDigits(unlogged.length) }) : t('open')}
      </Button>
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="flex max-h-[min(40rem,calc(100dvh-3rem))] flex-col gap-4 sm:max-w-lg">
          <DialogHeader className="pe-8">
            <DialogTitle className="leading-8">{t('title')}</DialogTitle>
            <DialogDescription className="leading-7">{t('lead', { count: graceDays, n: formatDigits(graceDays) })}</DialogDescription>
          </DialogHeader>
          <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-1">
            {listed.map((day) => (
              <li key={day.date} className="flex flex-col gap-1">
                <UnloggedLine day={day} today={today} />
                <ul className="flex flex-col divide-y divide-border border-y border-border">
                  {day.planIds.map((planId) => {
                    const plan = store.plans.find((p) => p.id === planId);
                    return plan ? <AskRow key={planId} plan={plan} date={day.date} context={context} onAnswered={handleAnswered} /> : null;
                  })}
                </ul>
              </li>
            ))}
          </ul>
          {listed.length === 0 ? <p className="text-sm leading-7 text-muted-foreground">{t('allFilled')}</p> : null}
          <Button variant="outline" tone="neutral" onClick={() => handleOpenChange(false)}>
            {t('close')}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** A day not logged yet and the days left to log it. No blame, no alarm. */
function UnloggedLine({ day, today }: { day: UnloggedDay; today: LocalDate }) {
  const t = useTranslations('practice.asks');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  return (
    <p className="flex flex-col text-base leading-7">
      <span className="font-medium">{day.date === addDays(today, -1) ? t('yesterday') : formatGregorian(day.date, locale, true)}</span>
      <span className="text-sm text-muted-foreground">{t('daysLeft', { count: day.daysLeft, n: formatDigits(day.daysLeft) })}</span>
    </p>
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
  const detailId = useId();
  const { today, habits, planDays, snapshot } = context;
  const words = usePlanWords(plan, habitOf(plan, habits));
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
  if (isPeopleRight(plan)) {
    return (
      <li className="flex flex-col gap-2 py-3">
        <p className="text-base leading-7 font-medium" lang={words.titleLang}>
          {words.title}
        </p>
        <RightDayChoice plan={plan} title={words.title} date={date} today={today} onAnswered={() => onAnswered(plan.id, date)} />
      </li>
    );
  }
  const slips = plan.slips?.[date];
  return (
    <li className="flex items-center gap-2 py-1">
      <CheckControl label={slipsPlan ? t(slips ? 'entered' : 'noSlip') : t('did')} state={slipsPlan ? slips !== undefined : box} detailId={detailId} isEnabled onToggle={handleToggle} />
      <p id={detailId} className="min-w-0 text-base leading-7">
        <span className="font-medium" lang={words.titleLang}>
          {words.title}
        </span>
      </p>
      {slipsPlan ? (
        <span className="ms-auto">
          <SlipCounter slips={slips} title={words.title} onCount={handleSlips} />
        </span>
      ) : null}
    </li>
  );
}
