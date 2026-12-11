'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { QadaKey } from '@thekra/practice-core';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { Button } from '@/components/shared/kit/button';
import { Input } from '@/components/ui/input';
import { formatDigits } from '@/lib/format/digits';
import { QADA_ESTIMATE_MAX_YEARS, qadaEstimate } from '@/lib/practice/qada';

interface IQadaEstimateProps {
  onUse: (owed: Record<QadaKey, number>) => void;
  onClose: () => void;
}

const wholeOrZero = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v) : v.trim() === '' ? 0 : Number.NaN);

/**
 * «تقدير تقريبي» (owner 2026-12-11, reports/القضاء ونماذج الإضافة.md): a span in years and months → five prayers a day
 * for that span (lib/practice/qada.ts `qadaEstimate`). It fills the form, which the member edits before saving, and says
 * plainly that it is an estimate to help him organise, not a ruling.
 */
export function QadaEstimate({ onUse, onClose }: IQadaEstimateProps) {
  const t = useTranslations('practice.qada.estimate');
  const [years, setYears] = useState('');
  const [months, setMonths] = useState('');
  const id = useId();
  const estimate = qadaEstimate(wholeOrZero(years), wholeOrZero(months));
  const typed = years.trim() !== '' || months.trim() !== '';
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <h3 id={`${id}-title`} className="text-base font-medium">
          {t('title')}
        </h3>
        <p className="text-sm leading-7">{t('question')}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <SpanField id={`${id}-years`} label={t('years')} value={years} onChange={setYears} max={QADA_ESTIMATE_MAX_YEARS} />
        <SpanField id={`${id}-months`} label={t('months')} value={months} onChange={setMonths} max={11} />
      </div>
      <p className="min-h-7 text-sm leading-7" aria-live="polite">
        {estimate ? (
          <span className="text-base font-medium">{t('result', { n: formatDigits(estimate.total) })}</span>
        ) : typed ? (
          <span className="text-muted-foreground">{t('range', { max: formatDigits(QADA_ESTIMATE_MAX_YEARS) })}</span>
        ) : null}
      </p>
      <p className="text-sm leading-7 text-muted-foreground">{t('note')}</p>
      <ActionPair>
        <Button disabled={!estimate} onClick={() => estimate && onUse(estimate.owed)}>
          {t('use')}
        </Button>
        <Button variant="outline" tone="neutral" onClick={onClose}>
          {t('cancel')}
        </Button>
      </ActionPair>
    </section>
  );
}

function SpanField({ id, label, value, onChange, max }: { id: string; label: string; value: string; onChange: (v: string) => void; max: number }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <Input id={id} type="number" inputMode="numeric" min={0} max={max} placeholder="0" className="h-11" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
