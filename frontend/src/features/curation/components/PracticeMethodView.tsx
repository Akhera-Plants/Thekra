'use client';

import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { METHOD_COUNT_RANGES, METHOD_SHARE_KEYS, type MethodConfig, type MethodCountKey } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { formatDigits } from '@/lib/format/digits';
import { z } from '@/lib/zod';
import { useAdminPracticeMethod, useAdminUpdatePracticeMethod } from '../hooks/useAdminPracticeMethod';
import { PageHeader } from './kit/PageHeader';

type FormKey = keyof MethodConfig;
type FormValues = Record<FormKey, string>;

/** Every number of the method, in the groups the form shows. */
const SECTIONS = {
  slips: ['milestones', 'windowDays', 'firstWindowSlips', 'windowSlips', 'consecutiveSlips', 'graceDays', 'minimumDaysNotice', 'reduceMin', 'reduceMax'],
  limits: ['worshipLimit', 'worshipLimitRaised', 'sinLimit', 'sinLimitRaised', 'archiveResetDays'],
  makeUp: ['makeUpDays', 'makeUpOfferDays'],
  words: ['commitmentDays', 'usualDeedShare', 'excellentShare', 'goodShare', 'earlyGoodShare', 'earlyDays', 'newsDays'],
  older: ['habitSettleDays', 'holdDays', 'increaseShare', 'hardestShare', 'relapseDays', 'relapseShare', 'graduationDays', 'graduationShare', 'graduationWindowDays'],
} as const satisfies Record<string, readonly FormKey[]>;
type SectionKey = keyof typeof SECTIONS;
const SECTION_KEYS = Object.keys(SECTIONS) as SectionKey[];
const COUNT_KEYS = Object.keys(METHOD_COUNT_RANGES) as MethodCountKey[];

const PERCENT = 100;
const DIGITS = /^\d+$/;
/** A share is typed as a whole percent, neither none nor all. */
const SHARE_RANGE: readonly [number, number] = [1, 99];
const MILESTONES = /^\d+([,،\s]+\d+)*$/;

/** The config as the form shows it: milestones as «30, 70, 90», shares as whole percents. */
function toForm(config: MethodConfig): FormValues {
  const counts = Object.fromEntries(COUNT_KEYS.map((key) => [key, String(config[key])]));
  const shares = Object.fromEntries(METHOD_SHARE_KEYS.map((key) => [key, String(Math.round(config[key] * PERCENT))]));
  return { milestones: config.milestones.join(', '), ...counts, ...shares } as FormValues;
}

function fromForm(values: FormValues): MethodConfig {
  const counts = Object.fromEntries(COUNT_KEYS.map((key) => [key, Number(formatDigits(values[key]))]));
  const shares = Object.fromEntries(METHOD_SHARE_KEYS.map((key) => [key, Number(formatDigits(values[key])) / PERCENT]));
  const milestones = formatDigits(values.milestones)
    .split(/[,،\s]+/)
    .filter(Boolean)
    .map(Number);
  return { milestones, ...counts, ...shares } as unknown as MethodConfig;
}

/** The range a number may take, as the form shows it; the milestones have none. */
function rangeOf(key: FormKey): readonly [number, number] | null {
  if (key === 'milestones') return null;
  return key in METHOD_COUNT_RANGES ? METHOD_COUNT_RANGES[key as MethodCountKey] : SHARE_RANGE;
}

/**
 * «أرقام المنهجية» (owner 2026-12-21, and 2026-12-22: every share and length of time): changed here by the admin alone
 * and read by the apps with no new release. The server checks the whole set (practice-core `validateMethodConfig`).
 */
export function PracticeMethodView() {
  const t = useTranslations('admin.practiceMethod');
  const { data, isLoading, isError } = useAdminPracticeMethod();
  const update = useAdminUpdatePracticeMethod();
  const schema = useMemo(() => {
    const whole = (key: FormKey) => {
      const [min, max] = rangeOf(key) ?? [0, Infinity];
      const isAllowed = (v: string) => DIGITS.test(v) && Number(v) >= min && Number(v) <= max;
      return z.string().refine((v) => isAllowed(formatDigits(v.trim())), t('errors.whole', { min, max }));
    };
    const milestones = z.string().refine((v) => MILESTONES.test(formatDigits(v.trim())), t('errors.milestones'));
    const numbers = Object.fromEntries([...COUNT_KEYS, ...METHOD_SHARE_KEYS].map((key) => [key, whole(key)]));
    return z.object({ milestones, ...numbers }) as unknown as z.ZodType<FormValues, FormValues>;
  }, [t]);
  const form = useForm<FormValues>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (data) form.reset(toForm(data.config));
  }, [data, form]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{t('loading')}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{t('loadError')}</p>;
  const defaults = toForm(data.defaults);
  const hintOf = (key: FormKey) => {
    const range = rangeOf(key);
    return range ? t('range', { min: range[0], max: range[1], value: defaults[key] }) : t('default', { value: defaults[key] });
  };
  const handleSubmit = form.handleSubmit((values) => update.mutate(fromForm(values)));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} description={t('description')} />
      <Form {...form}>
        <form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-8">
          {SECTION_KEYS.map((section) => (
            <section key={section} aria-labelledby={`method-${section}`} className="flex flex-col gap-5 border-b border-border pb-8">
              <h2 id={`method-${section}`} className="text-lg font-medium">
                {t(`sections.${section}`)}
              </h2>
              {SECTIONS[section].map((key) => (
                <FormField
                  key={key}
                  control={form.control}
                  name={key}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="leading-6">{t(`fields.${key}`)}</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value ?? ''} inputMode={key === 'milestones' ? 'text' : 'numeric'} className="h-11 w-48" />
                      </FormControl>
                      <FormDescription>{hintOf(key)}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
            </section>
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
