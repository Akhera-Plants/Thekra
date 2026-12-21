'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { LockKeyhole, Plus } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import { catalogMatchesFor, cleanCustomHabitTitle, CUSTOM_HABIT_TITLE_MAX, CUSTOM_HABIT_UNITS, type CustomHabitUnit } from '@thekra/practice-core';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { Button } from '@/components/shared/kit/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Link } from '@/i18n/navigation';
import { formatDigits } from '@/lib/format/digits';
import type { PracticeHabit } from '@/lib/types/practice';
import { z } from '@/lib/zod';
import { ChoiceChips } from '../steps/Chips';

const LEAVE_SIN_HREF = '/practice/leave-sin';

interface OwnHabitDialogProps {
  /** The field's text when the dialog opens: the search text, else the name already given. */
  initialName: string;
  initialUnit: CustomHabitUnit;
  /** The cleaned name and the unit; the flow moves on to the habit's time. */
  onConfirm: (title: string, unit: CustomHabitUnit) => void;
  /** The catalog the name is compared with (owner round 8, W6), the habits already added among them. */
  habits: readonly PracticeHabit[];
  /** True for a habit already in the member's habits: named, but not offered. */
  isTaken: (key: string) => boolean;
  /** A catalog habit chosen in place of a habit of the member's own. */
  onChooseHabit: (key: string) => void;
}

/**
 * «إضافة أخرى» (owner 2026-12-21, in place of the «عادة ليست في القائمة» card): a dialog that asks only the habit's name
 * and how it is tracked, then hands them to the flow, whose later steps are the catalog habit's. The name syncs in clear
 * like any plan, so a line sends a sin to «تخفَّف», where the name is encrypted. The name is compared with the catalog
 * as it is typed (owner round 8, W6): a habit the list already has is offered instead, and «التالي» chooses it.
 */
export function OwnHabitDialog({ initialName, initialUnit, onConfirm, habits, isTaken, onChooseHabit }: OwnHabitDialogProps) {
  const t = useTranslations('practice.addFlow.own');
  const english = useLocale() === 'en';
  const [open, setOpen] = useState(false);
  const schema = useMemo(
    () =>
      z.object({
        name: z.string().refine((value) => cleanCustomHabitTitle(value) !== null, { message: t('required') }),
        unit: z.enum(CUSTOM_HABIT_UNITS),
      }),
    [t],
  );
  type Values = z.infer<typeof schema>;
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', unit: initialUnit } });
  const name = useWatch({ control: form.control, name: 'name' });
  const { exact, similar } = useMemo(() => catalogMatchesFor(name, habits), [name, habits]);
  const titleOf = (habit: PracticeHabit) => (english ? habit.titleEn : habit.titleAr);
  const offered = similar.filter((h) => !isTaken(h.key));

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) form.reset({ name: cleanCustomHabitTitle(initialName) ?? '', unit: initialUnit });
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    // React bubbles a portal's submit to a form around the button: stop it here.
    event.stopPropagation();
    void form.handleSubmit(handleSubmit)(event);
  }

  function handleSubmit({ name: typed, unit }: Values) {
    const cleaned = cleanCustomHabitTitle(typed);
    if (!cleaned) return;
    if (exact) {
      if (!isTaken(exact.key)) chooseHabit(exact.key);
      return;
    }
    setOpen(false);
    onConfirm(cleaned, unit);
  }

  function chooseHabit(key: string) {
    setOpen(false);
    onChooseHabit(key);
  }

  return (
    <>
      <Button variant="outline" icon={<Plus aria-hidden />} onClick={() => handleOpenChange(true)}>
        {t('addOther')}
      </Button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-8">
            <DialogTitle className="leading-8">{t('option')}</DialogTitle>
            <DialogDescription className="leading-7">{t('optionHint')}</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={handleFormSubmit} className="flex flex-col gap-5" noValidate>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="leading-7">{t('nameLabel')}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        dir="auto"
                        maxLength={CUSTOM_HABIT_TITLE_MAX}
                        placeholder={t('namePlaceholder')}
                        autoComplete="off"
                        className="h-11"
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">{t('limit', { max: formatDigits(CUSTOM_HABIT_TITLE_MAX) })}</p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {exact ? (
                <p role="status" className="next-step !mt-0 text-sm leading-7">
                  {isTaken(exact.key) ? t('inPlans', { title: titleOf(exact) }) : t('inList', { title: titleOf(exact) })}
                </p>
              ) : null}
              {!exact && offered.length > 0 ? (
                <div role="status" className="flex flex-col gap-2">
                  <p className="text-sm leading-7 text-muted-foreground">{t('similar')}</p>
                  <div className="flex flex-wrap gap-2">
                    {offered.map((h) => (
                      <Button key={h.key} variant="outline" tone="primary" size="sm" onClick={() => chooseHabit(h.key)}>
                        {titleOf(h)}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}
              {exact ? null : (
                <FormField
                  control={form.control}
                  name="unit"
                  render={({ field }) => (
                  <ChoiceChips
                    legend={t('unitLegend')}
                    options={CUSTOM_HABIT_UNITS.map((u) => ({ value: u, label: t(u) }))}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              )}
              <p className="flex items-start gap-2 text-sm leading-7 text-muted-foreground">
                <LockKeyhole aria-hidden className="mt-1.5 size-4 shrink-0 text-primary-text" />
                <span>
                  {t('sinNote')}{' '}
                  <Link href={LEAVE_SIN_HREF} className="whitespace-nowrap font-medium text-primary-text underline underline-offset-4">
                    {t('sinLink')}
                  </Link>
                </span>
              </p>
              <ActionPair>
                <Button type="submit" disabled={exact !== null && isTaken(exact.key)}>
                  {exact ? t('choose') : t('next')} <DirectionalArrow />
                </Button>
                <Button variant="outline" tone="neutral" onClick={() => handleOpenChange(false)}>
                  {t('cancel')}
                </Button>
              </ActionPair>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
