'use client';

import { useId, useMemo, useState, type FormEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarCheck, Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { daysUntilRamadan, FASTING_QADA_OWED_MAX, logFastingDays, setFastingQada, type FastingQada, type Store } from '@thekra/practice-core';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { Button } from '@/components/shared/kit/button';
import { TitleRow } from '@/components/shared/kit/title-row';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { formatDigits } from '@/lib/format/digits';
import { updateStore } from '@/lib/practice/local-store';
import { z } from '@/lib/zod';
import { QadaRing } from '../wird/QadaSection';

interface IFastingQadaSectionProps {
  store: Store;
  today: string;
}

interface IFastingQadaValues {
  owed: string;
  done: string;
}

const save = (next: FastingQada | null) => updateStore((s) => setFastingQada(s, next));
const change = (add: number) =>
  updateStore((s) => (s.settings.fastingQada ? setFastingQada(s, logFastingDays(s.settings.fastingQada, add)) : s));
const WHOLE = /^\d+$/;

/**
 * «قضاء الصيام» of «فرائضي» (owner 2026-12-11; flow redone after round 8). The card shows the ring, «أنجزت n من m» and
 * what is left (information only: no streak, no pace, no «behind» words). The one frequent act is one tap: «سجّل يومًا
 * قضيته» (+1, with «تراجع»), beside «عدّل» opposite the title. The rare ones (start, change the counts, delete) open one dialog with both numbers and a
 * clear «احفظ». Synced with the account in the settings (round 8, R7, practice-core `qada.ts`).
 */
export function FastingQadaSection({ store, today }: IFastingQadaSectionProps) {
  const t = useTranslations('practice.fastingQada');
  const record = store.settings.fastingQada ?? null;
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const headingId = useId();
  const untilRamadan = daysUntilRamadan(today, store.settings.hijriOffset);

  function handleLogDay() {
    change(1);
    toast.success(t('loggedToast'), { action: { label: t('undo'), onClick: () => change(-1) } });
  }

  function handleSave(values: { owed: number; done: number }) {
    save({ ...values, startedOn: record?.startedOn ?? today });
    setIsDialogOpen(false);
  }

  function handleRemove() {
    const kept = record;
    save(null);
    setIsDialogOpen(false);
    toast.success(t('removedAll'), { action: { label: t('undo'), onClick: () => save(kept) } });
  }

  const dialog = (
    // Remounted on each opening, so the fields start from the record as it is now.
    <FastingQadaDialog
      key={isDialogOpen ? 'open' : 'closed'}
      open={isDialogOpen}
      onOpenChange={setIsDialogOpen}
      record={record}
      onSave={handleSave}
      onRemove={record ? handleRemove : undefined}
    />
  );
  const header = (
    <TitleRow
      action={
        record ? (
          <div className="flex flex-wrap justify-end gap-2">
            {record.owed > record.done ? (
              <Button variant="outline" tone="primary" size="sm" icon={<CalendarCheck aria-hidden />} onClick={handleLogDay}>
                {t('logDay')}
              </Button>
            ) : null}
            <Button variant="outline" tone="primary" size="sm" icon={<Pencil aria-hidden />} onClick={() => setIsDialogOpen(true)}>
              {t('edit')}
            </Button>
          </div>
        ) : (
          <Button variant="outline" tone="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setIsDialogOpen(true)}>
            {t('begin')}
          </Button>
        )
      }
    >
      <h2 id={headingId} className="text-2xl font-medium">
        {t('title')}
      </h2>
    </TitleRow>
  );

  if (!record) {
    return (
      <section aria-labelledby={headingId} className="flex flex-col gap-2">
        {header}
        <p className="text-sm leading-7 text-muted-foreground">{t('lead')}</p>
        {dialog}
      </section>
    );
  }

  const remaining = record.owed - record.done;
  const started = record.done > 0;
  const doneOf = t('doneOf', { done: formatDigits(record.done), owed: formatDigits(record.owed) });
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      {header}
      <div className="flex flex-wrap items-center gap-5">
        {/* No day made up yet: no «0%» ring and no «أنجزت 0» (و31). */}
        {started ? <QadaRing percent={Math.round((record.done / record.owed) * 100)} label={doneOf} /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm leading-7">
          {started ? (
            <p className="text-base font-medium" aria-live="polite">
              {doneOf}
            </p>
          ) : null}
          <p className={started ? 'text-muted-foreground' : 'text-base font-medium'}>
            {remaining === 0 ? t('finished') : t('left', { count: remaining, n: formatDigits(remaining) })}
            {untilRamadan !== null ? ` · ${t('untilRamadan', { count: untilRamadan, n: formatDigits(untilRamadan) })}` : null}
          </p>
        </div>
      </div>
      {dialog}
    </section>
  );
}

interface IFastingQadaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record: FastingQada | null;
  onSave: (values: { owed: number; done: number }) => void;
  onRemove?: () => void;
}

/** Starts the record or changes both counts; «احفظ» is the only way a change lands (an empty «قضيت» is 0). */
function FastingQadaDialog({ open, onOpenChange, record, onSave, onRemove }: IFastingQadaDialogProps) {
  const t = useTranslations('practice.fastingQada');
  const schema = useMemo(
    () =>
      z
        .object({ owed: z.string(), done: z.string() })
        .superRefine((values, ctx) => {
          const owed = formatDigits(values.owed.trim());
          const done = formatDigits(values.done.trim());
          const owedN = WHOLE.test(owed) ? Number(owed) : 0;
          if (owedN < 1 || owedN > FASTING_QADA_OWED_MAX) {
            ctx.addIssue({ code: 'custom', path: ['owed'], message: t('owedError', { max: formatDigits(FASTING_QADA_OWED_MAX) }) });
            return;
          }
          const doneText = done === '' ? '0' : done;
          if (!WHOLE.test(doneText) || Number(doneText) > owedN)
            ctx.addIssue({ code: 'custom', path: ['done'], message: t('doneError', { max: formatDigits(owedN) }) });
        }),
    [t],
  );
  const form = useForm<IFastingQadaValues>({
    resolver: zodResolver(schema),
    defaultValues: { owed: record ? String(record.owed) : '', done: record ? String(record.done) : '' },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.stopPropagation();
    void form.handleSubmit(({ owed, done }) => onSave({ owed: Number(formatDigits(owed.trim())), done: Number(formatDigits(done.trim()) || '0') }))(event);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="pe-8">
          <DialogTitle className="leading-8">{t(record ? 'editTitle' : 'begin')}</DialogTitle>
          <DialogDescription className="leading-7">{t('dialogLead')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <CountField name="owed" label={t('owedLabel')} form={form} autoFocus />
            <CountField name="done" label={t('doneLabel')} form={form} />
            <ActionPair>
              <Button type="submit">{t('save')}</Button>
              <Button variant="outline" tone="neutral" onClick={() => onOpenChange(false)}>
                {t('cancel')}
              </Button>
            </ActionPair>
            {onRemove ? (
              <Button variant="outline" tone="destructive" size="sm" className="self-start" onClick={onRemove}>
                {t('remove')}
              </Button>
            ) : null}
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

interface ICountFieldProps {
  name: keyof IFastingQadaValues;
  label: string;
  form: ReturnType<typeof useForm<IFastingQadaValues>>;
  autoFocus?: boolean;
}

function CountField({ name, label, form, autoFocus }: ICountFieldProps) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel className="leading-7">{label}</FormLabel>
          <FormControl>
            <Input {...field} type="text" inputMode="numeric" autoComplete="off" autoFocus={autoFocus} className="h-11 max-w-40 tabular-nums" />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
