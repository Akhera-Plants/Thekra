'use client';

import { Sprout } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { activePrograms, isLightenCovered, programCounters, type SinProgram } from '@thekra/practice-core';
import { Link } from '@/i18n/navigation';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { Button } from '@/components/shared/kit/button';
import { TitleRow } from '@/components/shared/kit/title-row';
import { formatDigits } from '@/lib/format/digits';
import { useSinNames } from '../../hooks/useSinNames';
import { useSinVault } from '../../hooks/useSinVault';
import { useWirdContext, type WirdContext } from '../../hooks/useWirdContext';
import { CoveredGate } from '../lighten/CoveredGate';
import { PracticeLoading } from '../PracticeLoading';

/** The sins list, the same one «تخفَّف من ذنب» opens: a program starts from a sin's page. */
const SINS_LIST = '/sins';

/**
 * «عاداتي › توباتي» (owner 2026-12-11, the app's trial «توباتي»): the «تخفَّف» programs as COVERED rows (CoveredGate: a tap
 * asks the privacy code first; no sin name shows before it), with a quiet «ابدأ برنامجًا آخر», or, without a program,
 * one line and «ابدأ البرنامج». Both open the sins list.
 */
export function TawbaView() {
  const context = useWirdContext();
  const { userId, vault } = useSinVault();
  if (!context || (userId && vault.isPending)) return <PracticeLoading />;
  return <TawbaBody context={context} hasVault={Boolean(vault.data)} />;
}

function TawbaBody({ context, hasVault }: { context: WirdContext; hasVault: boolean }) {
  const t = useTranslations('practice.tawba');
  const { store } = context.snapshot;
  const programs = activePrograms(store.programs);
  if (!hasVault && programs.length === 0) return <TawbaStart />;
  return (
    <section aria-labelledby="tawba-title" className="flex flex-col gap-3">
      <TitleRow
        action={
          <Link href={SINS_LIST} className="outline-button px-3 text-sm">
            {t('more')}
          </Link>
        }
      >
        <h2 id="tawba-title" className="text-2xl font-medium">
          {t('title')}
        </h2>
      </TitleRow>
      <ul className="flex flex-col divide-y divide-border border-y border-border">
        <CoveredGate store={store}>
          {(open) =>
            open.length > 0 ? (
              open.map((p) => <ProgramRow key={p.sinSlug} program={p} today={context.today} />)
            ) : (
              <li className="py-3 text-sm leading-7 text-muted-foreground">{t('noneOpen')}</li>
            )
          }
        </CoveredGate>
      </ul>
      {isLightenCovered(store) ? <p className="text-sm leading-7 text-muted-foreground">{t('covered')}</p> : null}
    </section>
  );
}

function TawbaStart() {
  const t = useTranslations('practice.tawba');
  return (
    <section aria-labelledby="tawba-title" className="flex flex-col items-start gap-3">
      <h2 id="tawba-title" className="text-2xl font-medium">
        {t('title')}
      </h2>
      <p className="max-w-reading text-base leading-7 text-muted-foreground">{t('lead')}</p>
      <Button asChild>
        <Link href={SINS_LIST}>
          <Sprout aria-hidden />
          {t('start')}
        </Link>
      </Button>
    </section>
  );
}

/** A «تخفَّف» program as a row (only rendered once the programs are open): its sin and the days of steadiness. */
function ProgramRow({ program, today }: { program: SinProgram; today: string }) {
  const t = useTranslations('practice.myHabits');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const sins = useSinNames(locale);
  const sin = sins.data?.find((s) => s.slug === program.sinSlug);
  const name = sin ? (locale === 'en' ? sin.name || sin.nameAr : sin.nameAr) : t('lightenType');
  const counters = programCounters(program, today);
  return (
    <li className="py-1">
      <Link
        href="/practice/leave-sin"
        className="group flex min-h-16 items-center gap-3 rounded-xl px-2 py-3 transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Sprout className="size-[1.125rem]" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-lg leading-7 font-medium break-words">{name}</span>
          <span className="text-sm leading-6 text-muted-foreground">
            {t('lightenType')}
            {counters ? ` · ${t('lightenDays', { count: counters.daysSinceRepentance, n: formatDigits(counters.daysSinceRepentance) })}` : null}
          </span>
        </span>
        <DirectionalArrow className="size-4 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100" />
      </Link>
    </li>
  );
}
