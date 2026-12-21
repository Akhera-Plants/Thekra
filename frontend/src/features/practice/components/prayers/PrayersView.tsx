'use client';

import { useMemo, useState } from 'react';
import { Eye, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { createCustomPeriodic, fardEnabled, limits, setFardTracking, upsertPlan, type Plan } from '@thekra/practice-core';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/shared/kit/button';
import { TitleRow } from '@/components/shared/kit/title-row';
import { SectionDivider } from '@/components/shared/SectionDivider';
import { newUuid } from '@/lib/practice/ids';
import { limitOptions } from '@/lib/practice/limits';
import { useSession } from '@/features/auth/hooks/useSession';
import { updateStore } from '@/lib/practice/local-store';
import { useHydrated } from '@/lib/practice/screen-stores';
import { JUMUA_ICON } from '@/lib/practice/row-icons';
import { JUMUA_REMINDER, JUMUA_RULE, jumuaPlanOf, periodicActsOnly } from '@/lib/practice/wird';
import { useSignInHrefs } from '../../hooks/useSignInHref';
import { useWirdContext, type WirdContext } from '../../hooks/useWirdContext';
import { DeleteDialog } from '../habits/HabitActions';
import { ActRow } from '../hub/PeriodicView';
import { LimitSheet } from '../LimitSheet';
import { PracticeLoading } from '../PracticeLoading';
import { FardSection } from '../wird/FardSection';
import { QadaSection } from '../wird/QadaSection';
import { FastingQadaSection } from './FastingQadaSection';

/** The good-deed topic whose verified texts speak of «صلاة الجمعة» (the app's suggestion topic). */
const JUMUA_TOPIC = '/good-deeds/jumua';

/**
 * «عاداتي › فرائضي» (owner 2026-12-11, the app's trial «فرائضي»). Owner round 8 (R6, R8): four sections of one shape
 * (title, its one action opposite it, a short line), ordered by weight and use: the five prayers of each day, then
 * «فرائض دورية» («صلاة الجمعة», each week), then what is made up: «قضاء الصلوات» and «قضاء الصيام», all synced with
 * the account. A guest reads one line at the top (R7): kept in this browser, and signing in syncs it. No prayer times
 * here (they stay in the settings).
 */
export function PrayersView() {
  const context = useWirdContext();
  if (!context) return <PracticeLoading />;
  return <PrayersBody context={context} />;
}

function PrayersBody({ context }: { context: WirdContext }) {
  const { snapshot, today } = context;
  const { store } = snapshot;
  return (
    <div className="section-columns">
      <GuestLine />
      {fardEnabled(store) ? <FardSection store={store} today={today} showQada={false} /> : <FardOff />}
      <SectionDivider />
      <FardPeriodicSection context={context} />
      <SectionDivider />
      <QadaSection store={store} today={today} headingLevel={2} />
      <SectionDivider />
      <FastingQadaSection store={store} today={today} />
    </div>
  );
}

/** For a guest only: what this page holds is in this browser, and signing in syncs it with the account. */
function GuestLine() {
  const t = useTranslations('practice.fard');
  const hydrated = useHydrated();
  const { isAuthenticated, isLoading } = useSession();
  const hrefs = useSignInHrefs();
  if (!hydrated || isLoading || isAuthenticated) return null;
  return (
    <p className="section-columns-full text-sm leading-7 text-muted-foreground">
      {t.rich('guestLine', {
        link: (chunks) => (
          <Link href={hrefs.login} className="font-medium text-primary-text underline-offset-4 hover:underline">
            {chunks}
          </Link>
        ),
      })}
    </p>
  );
}

/** The five prayers while the member keeps them hidden: the switch that shows them again, opposite the title. */
function FardOff() {
  const t = useTranslations('practice.fard');
  return (
    <section aria-labelledby="fard-off-title" className="flex flex-col gap-2">
      <TitleRow
        action={
          <Button
            variant="outline"
            tone="primary"
            size="sm"
            icon={<Eye aria-hidden />}
            onClick={() => {
              updateStore((s) => setFardTracking(s, true));
              toast.success(t('shown'));
            }}
          >
            {t('turnOn')}
          </Button>
        }
      >
        <h2 id="fard-off-title" className="text-2xl font-medium">
          {t('title')}
        </h2>
      </TitleRow>
      <p className="text-sm leading-7 text-muted-foreground">{t('offLine')}</p>
    </section>
  );
}

/** «فرائض دورية»: «صلاة الجمعة», as the member's act once added (its row as in «الأعمال الدورية»), or offered. */
function FardPeriodicSection({ context }: { context: WirdContext }) {
  const t = useTranslations('practice.fardPeriodic');
  const { snapshot, today, habits, planDays } = context;
  const { store } = snapshot;
  const [deleting, setDeleting] = useState<Plan | null>(null);
  const [limitOpen, setLimitOpen] = useState(false);
  const plan = jumuaPlanOf(store.plans);
  const planLimits = useMemo(() => limits(store, today, limitOptions(habits)), [store, today, habits]);
  const next = useMemo(() => {
    if (!plan) return null;
    return periodicActsOnly(store, today, planDays, habits).find((act) => act.kind === 'habit' && act.id === plan.id)?.next ?? null;
  }, [plan, store, today, planDays, habits]);

  function add() {
    if (!planLimits.canAdd('periodic')) {
      setLimitOpen(true);
      return;
    }
    const created = createCustomPeriodic({ id: newUuid(), title: t('jumua.title'), rule: JUMUA_RULE, slots: [JUMUA_REMINDER], createdOn: today });
    updateStore((s) => upsertPlan(s, created));
    toast.success(t('added'));
  }

  return (
    <section aria-labelledby="fard-periodic-title" className="flex flex-col gap-3">
      <h2 id="fard-periodic-title" className="text-2xl font-medium">
        {t('title')}
      </h2>
      <ul className="flex flex-col divide-y divide-border border-y border-border">
        {plan ? <ActRow plan={plan} next={next} context={context} onDelete={() => setDeleting(plan)} /> : <JumuaOffer onAdd={add} />}
      </ul>
      <p className="text-sm leading-7 text-muted-foreground">{t('ramadan')}</p>
      <DeleteDialog plan={deleting} habits={habits} onOpenChange={(o) => (o ? undefined : setDeleting(null))} />
      <LimitSheet
        kind="periodic"
        open={limitOpen}
        onOpenChange={setLimitOpen}
        limits={planLimits}
        store={store}
        habits={habits}
        today={today}
      />
    </section>
  );
}

function JumuaOffer({ onAdd }: { onAdd: () => void }) {
  const t = useTranslations('practice.fardPeriodic');
  const title = t('jumua.title');
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <JUMUA_ICON aria-hidden className="size-6 shrink-0 text-primary-text" strokeWidth={1.5} />
        <span className="flex min-w-0 flex-col">
          <span className="text-lg leading-7 font-medium">{title}</span>
          <span className="text-sm leading-6 text-muted-foreground">{t('jumua.rhythm')}</span>
        </span>
      </span>
      <span className="flex items-center gap-1">
        <Link href={JUMUA_TOPIC} className="text-link inline-flex min-h-11 items-center px-2 text-sm" aria-label={t('virtueNamed', { title })}>
          {t('virtue')}
        </Link>
        <Button variant="outline" tone="primary" size="sm" icon={<Plus aria-hidden />} aria-label={t('addNamed', { title })} onClick={onAdd}>
          {t('add')}
        </Button>
      </span>
    </li>
  );
}
