'use client';

import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import type { MethodConfig } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { formatDigits } from '@/lib/format/digits';
import { z } from '@/lib/zod';
import { useAdminPracticeMethod, useAdminUpdatePracticeMethod } from '../hooks/useAdminPracticeMethod';
import { PageHeader } from './kit/PageHeader';

/** The whole-number fields, in the order the form shows them (the shares and the milestones are apart). */
const COUNT_FIELDS = [
  'windowDays',
  'firstWindowSlips',
  'windowSlips',
  'consecutiveSlips',
  'graceDays',
  'minimumDaysNotice',
  'worshipLimit',
  'worshipLimitRaised',
  'sinLimit',
  'sinLimitRaised',
] as const;
const SHARE_FIELDS = ['reduceMin', 'reduceMax'] as const;
type FormKey = 'milestones' | (typeof COUNT_FIELDS)[number] | (typeof SHARE_FIELDS)[number];
type FormValues = Record<FormKey, string>;

const PERCENT = 100;
const DIGITS = /^\d+$/;
const MILESTONES = /^\d+([,،\s]+\d+)*$/;

/** The config as the form shows it: milestones as «30, 70, 90», shares as whole percents. */
function toForm(config: MethodConfig): FormValues {
  const counts = Object.fromEntries(COUNT_FIELDS.map((key) => [key, String(config[key])]));
  const shares = Object.fromEntries(SHARE_FIELDS.map((key) => [key, String(Math.round(config[key] * PERCENT))]));
  return { milestones: config.milestones.join(', '), ...counts, ...shares } as FormValues;
}

function fromForm(values: FormValues): MethodConfig {
  const counts = Object.fromEntries(COUNT_FIELDS.map((key) => [key, Number(formatDigits(values[key]))]));
  const shares = Object.fromEntries(SHARE_FIELDS.map((key) => [key, Number(formatDigits(values[key])) / PERCENT]));
  const milestones = formatDigits(values.milestones)
    .split(/[,،\s]+/)
    .filter(Boolean)
    .map(Number);
  return { milestones, ...counts, ...shares } as unknown as MethodConfig;
}

/**
 * «أرقام منهجية الزلّات» (owner 2026-12-21): every number of the method, changed here and read by the apps with no new
 * release. The server checks the whole set (practice-core `validateMethodConfig`); the form checks the shape only.
 */
export function PracticeMethodView() {
  const t = useTranslations('admin.practiceMethod');
  const { data, isLoading, isError } = useAdminPracticeMethod();
  const update = useAdminUpdatePracticeMethod();
  const schema = useMemo(() => {
    const whole = z.string().refine((v) => DIGITS.test(formatDigits(v.trim())), t('errors.whole'));
    return z.object({
      milestones: z.string().refine((v) => MILESTONES.test(formatDigits(v.trim())), t('errors.milestones')),
      windowDays: whole,
      firstWindowSlips: whole,
      windowSlips: whole,
      consecutiveSlips: whole,
      graceDays: whole,
      minimumDaysNotice: whole,
      worshipLimit: whole,
      worshipLimitRaised: whole,
      sinLimit: whole,
      sinLimitRaised: whole,
      reduceMin: whole,
      reduceMax: whole,
    }) satisfies z.ZodType<FormValues>;
  }, [t]);
  const form = useForm<FormValues>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (data) form.reset(toForm(data.config));
  }, [data, form]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{t('loading')}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{t('loadError')}</p>;
  const defaults = toForm(data.defaults);
  const fields: FormKey[] = ['milestones', ...COUNT_FIELDS, ...SHARE_FIELDS];
  const handleSubmit = form.handleSubmit((values) => update.mutate(fromForm(values)));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} description={t('description')} />
      <Form {...form}>
        <form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-5">
          {fields.map((key) => (
            <FormField
              key={key}
              control={form.control}
              name={key}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t(`fields.${key}`)}</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} inputMode={key === 'milestones' ? 'text' : 'numeric'} className="h-11 w-48" />
                  </FormControl>
                  <FormDescription>{t('default', { value: defaults[key] })}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={update.isPending}>
              {t('save')}
            </Button>
            <Button type="button" variant="outline" tone="neutral" onClick={() => form.reset(defaults)}>
              {t('useDefaults')}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
