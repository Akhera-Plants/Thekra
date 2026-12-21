'use client';

import { useCallback, useId, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { addDays, answerDidIt, answerDidNot, dayLogState, didItBox, pendingAsks, updatePlan, type LocalDate, type Plan } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { formatDigits } from '@/lib/format/digits';
import { formatGregorian } from '@/lib/practice/format';
import { limitOptions } from '@/lib/practice/limits';
import { updateStore } from '@/lib/practice/local-store';
import { habitOf } from '@/lib/practice/plans';
import type { WirdContext } from '../../hooks/useWirdContext';
import { CheckControl } from '../hub/AgendaRows';
import { usePlanWords } from '../plan-words';

/** Rows shown before «المزيد». */
const SHOWN = 2;

/**
 * «هل فعلتها؟» (round 6, C-01j): a recent asked day of a habit with no log asks one plain question with one «فعلتها» box
 * (owner 2026-12-21): ticking logs the day's amount, unticking marks «لم أفعل» (a corrected 0, synced). An answered row
 * stays while the card is open, so a wrong tick can be undone. No empty entries; after the short window the day is just
 * «لم تتم» in «سجلّي». Newest day first; a toast after each answer.
 */
export function AsksCard({ context }: { context: WirdContext }) {
  const t = useTranslations('practice.asks');
  const { snapshot, today, habits, planDays } = context;
  const { store } = snapshot;
  const [all, setAll] = useState(false);
  const [answered, setAnswered] = useState<{ planId: string; date: LocalDate }[]>([]);
  const asks = useMemo(
    () => pendingAsks(store, today, { ...planDays, isPeriodicAct: limitOptions(habits).isPeriodicAct, keep: answered }),
    [store, today, planDays, habits, answered],
  );
  const handleAnswered = useCallback((planId: string, date: LocalDate) => {
    setAnswered((rows) => (rows.some((r) => r.planId === planId && r.date === date) ? rows : [...rows, { planId, date }]));
  }, []);
  if (asks.length === 0) return null;
  const shown = all ? asks : asks.slice(0, SHOWN);
  return (
    <section aria-labelledby="asks-title" className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
      <h3 id="asks-title" className="text-base font-medium">
        {t('title')}
      </h3>
      <ul className="flex flex-col divide-y divide-border">
        {shown.map((ask) => {
          const plan = store.plans.find((p) => p.id === ask.planId);
          return plan ? <AskRow key={`${ask.planId}-${ask.date}`} plan={plan} date={ask.date} context={context} onAnswered={handleAnswered} /> : null;
        })}
      </ul>
      {asks.length > SHOWN ? (
        <Button variant="ghost" tone="primary" size="sm" className="self-start" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? t('less') : t('more', { n: formatDigits(asks.length - SHOWN) })}
        </Button>
      ) : null}
    </section>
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
  const handleToggle = useCallback(() => {
    const did = box !== true;
    updateStore((s) => updatePlan(s, plan.id, (p) => (did ? answerDidIt(s, p, date, today) : answerDidNot(p, date, today))));
    onAnswered(plan.id, date);
    toast.success(t(did ? 'savedDid' : 'savedDidNot'));
  }, [box, plan.id, date, today, onAnswered, t]);
  if (box === null) return null;
  return (
    <li className="flex items-center gap-2 py-1">
      <CheckControl label={t('did')} state={box} detailId={detailId} isEnabled onToggle={handleToggle} />
      <p id={detailId} className="min-w-0 text-base leading-7">
        <span className="font-medium" lang={words.titleLang}>
          {words.title}
        </span>
        <span className="text-sm text-muted-foreground"> · {when}</span>
      </p>
    </li>
  );
}
