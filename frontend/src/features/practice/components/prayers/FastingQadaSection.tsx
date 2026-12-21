'use client';

import { useId, useState, type FormEvent } from 'react';
import { Minus, Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { Button } from '@/components/shared/kit/button';
import { TitleRow } from '@/components/shared/kit/title-row';
import { Input } from '@/components/ui/input';
import { formatDigits } from '@/lib/format/digits';
import {
  daysUntilRamadan,
  FASTING_QADA_OWED_MAX,
  isFastingOwed,
  logFastingDays,
  withFastingOwed,
  type FastingQada,
} from '@/lib/practice/qada';
import { fastingQadaStore, useFastingQada } from '@/lib/practice/screen-stores';
import { QadaRing } from '../wird/QadaSection';

interface IFastingQadaSectionProps {
  today: string;
  hijriOffset: number;
}

const save = (next: FastingQada | null) => fastingQadaStore.update(() => next);
const change = (add: number) => fastingQadaStore.update((current) => (current ? logFastingDays(current, add) : current));

/**
 * «قضاء الصيام» of «فرائضي» (owner 2026-12-11): the days owed and the days made up (− / + with «تراجع»), «أنجزت n من m»
 * and the days left before Ramadan as information only. No streak, no pace, no «behind» words. Kept in this browser
 * only for now (`fastingQadaStore`), and the section says so.
 */
export function FastingQadaSection({ today, hijriOffset }: IFastingQadaSectionProps) {
  const t = useTranslations('practice.fastingQada');
  const record = useFastingQada();
  const [editing, setEditing] = useState(false);
  const headingId = useId();
  const untilRamadan = daysUntilRamadan(today, hijriOffset);

  function step(add: 1 | -1) {
    change(add);
    toast.success(t(add > 0 ? 'loggedToast' : 'removedToast'), { action: { label: t('undo'), onClick: () => change(-add) } });
  }

  function remove() {
    const kept = record;
    save(null);
    setEditing(false);
    toast.success(t('removedAll'), { action: { label: t('undo'), onClick: () => save(kept) } });
  }

  const deviceNote = <p className="text-sm leading-7 text-muted-foreground">{t('deviceOnly')}</p>;
  const title = (
    <h2 id={headingId} className="text-2xl font-medium">
      {t('title')}
    </h2>
  );

  if (!record && !editing) {
    return (
      <section aria-labelledby={headingId} className="flex flex-col gap-2">
        <TitleRow
          action={
            <Button variant="outline" tone="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setEditing(true)}>
              {t('begin')}
            </Button>
          }
        >
          {title}
        </TitleRow>
        <p className="text-sm leading-7 text-muted-foreground">{t('lead')}</p>
        {deviceNote}
      </section>
    );
  }

  if (!record || editing) {
    return (
      <section aria-labelledby={headingId} className="flex flex-col gap-3">
        {title}
        {record ? null : <p className="text-sm leading-7 text-muted-foreground">{t('lead')}</p>}
        <FastingOwedForm
          initial={record}
          onSave={(owed) => {
            save(withFastingOwed(record, owed, today));
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
          onRemove={record ? remove : undefined}
        />
        {deviceNote}
      </section>
    );
  }

  const remaining = record.owed - record.done;
  const doneOf = t('doneOf', { done: formatDigits(record.done), owed: formatDigits(record.owed) });
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <TitleRow
        action={
          <Button variant="ghost" tone="primary" size="sm" icon={<Pencil aria-hidden />} onClick={() => setEditing(true)}>
            {t('edit')}
          </Button>
        }
      >
        {title}
      </TitleRow>
      <div className="flex flex-wrap items-center gap-5">
        <QadaRing percent={Math.round((record.done / record.owed) * 100)} label={doneOf} />
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm leading-7">
          <p className="text-base font-medium">{doneOf}</p>
          <p className="text-muted-foreground">
            {remaining === 0 ? t('finished') : t('left', { count: remaining, n: formatDigits(remaining) })}
            {untilRamadan !== null ? ` · ${t('untilRamadan', { count: untilRamadan, n: formatDigits(untilRamadan) })}` : null}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 border-y border-border py-2">
        <span className="min-w-0 flex-1 text-base">{t('days')}</span>
        <Button variant="outline" tone="neutral" size="sm" iconOnly icon={<Minus aria-hidden />} aria-label={t('less')} disabled={record.done === 0} onClick={() => step(-1)} />
        <span className="min-w-10 text-center text-xl font-medium tabular-nums" aria-live="polite">
          {formatDigits(record.done)}
        </span>
        <Button variant="outline" tone="primary" size="sm" iconOnly icon={<Plus aria-hidden />} aria-label={t('more')} disabled={remaining === 0} onClick={() => step(1)} />
      </div>
      {deviceNote}
    </section>
  );
}

interface IFastingOwedFormProps {
  initial: FastingQada | null;
  onSave: (owed: number) => void;
  onCancel: () => void;
  onRemove?: () => void;
}

/** «كم يومًا عليك؟»: starts the record or changes its count (what was made up stays). */
function FastingOwedForm({ initial, onSave, onCancel, onRemove }: IFastingOwedFormProps) {
  const t = useTranslations('practice.fastingQada');
  const [value, setValue] = useState(initial ? String(initial.owed) : '');
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const owed = /^\d+$/.test(value.trim()) ? Number(value) : 0;
    if (!isFastingOwed(owed)) {
      setError(t('owedError', { max: formatDigits(FASTING_QADA_OWED_MAX) }));
      return;
    }
    onSave(owed);
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex max-w-xs flex-col gap-1">
        <label htmlFor={id} className="text-sm">
          {t('owedLabel')}
        </label>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={FASTING_QADA_OWED_MAX}
          autoFocus
          className="h-11"
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
        />
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <ActionPair>
        <Button type="submit">{initial ? t('save') : t('start')}</Button>
        <Button variant="outline" tone="neutral" onClick={onCancel}>
          {t('cancel')}
        </Button>
      </ActionPair>
      {onRemove ? (
        <Button variant="ghost" tone="destructive" size="sm" className="self-start" onClick={onRemove}>
          {t('remove')}
        </Button>
      ) : null}
    </form>
  );
}
