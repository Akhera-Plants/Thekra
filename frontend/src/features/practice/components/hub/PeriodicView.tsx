'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, HeartHandshake, Pencil, Plus, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  activePeriodicActs,
  addDays,
  correctLog,
  isCustomPeriodic,
  limits,
  logForDay,
  parseDate,
  PERIODIC_ACTS,
  updatePlan,
  type LimitKind,
  type Plan,
} from '@thekra/practice-core';
import { Link, useRouter } from '@/i18n/navigation';
import { Button } from '@/components/shared/kit/button';
import { TitleRow } from '@/components/shared/kit/title-row';
import { SectionDivider } from '@/components/shared/SectionDivider';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDigits } from '@/lib/format/digits';
import { formatGregorian } from '@/lib/practice/format';
import { limitOptions } from '@/lib/practice/limits';
import { notificationPrefsOf, updateStore } from '@/lib/practice/local-store';
import { isSuggestionKey } from '@/lib/practice/periodic-suggestions';
import { isSilentAct, lastDoneOn, ruleIntervalWords } from '@/lib/practice/reminder-interval';
import { habitOf } from '@/lib/practice/plans';
import { periodicActsOnly } from '@/lib/practice/wird';
import { useHijriLabel } from '../../hooks/useHijriLabel';
import { useMissedDay } from '../../hooks/useMissedDay';
import { useWirdContext, type WirdContext } from '../../hooks/useWirdContext';
import { DeleteDialog } from '../habits/HabitActions';
import { LimitSheet } from '../LimitSheet';
import { SilatPeople } from '../people/SilatPeople';
import { AddActDialog, type AddActView } from '../periodic/AddActDialog';
import { PeriodicActForm } from '../periodic/PeriodicActForm';
import { PracticeLoading } from '../PracticeLoading';
import { usePlanWords } from '../plan-words';
import { FixButton } from '../wird/FixDialog';

/**
 * «عاداتي › الأعمال الدورية» (round 6 §6, C-10 / C-17 / C-24 a / C-25; reference layout with our visuals): EVERY periodic
 * act in one place. «صلة الرحم والأحباب» is always first, with the people lists inside it (the old «أهلي وناسي»). Then
 * the member's other acts (practice-core `PERIODIC_ACTS` order, then his own), each row with its next date, «سجّل
 * العمل» (logs today, with «تراجع»; «سُجّل اليوم» once done), an «تعديل» link and a visible trash icon (asks first) —
 * the same row as the app (C-24 a). ONE «أضف عملًا دوريًا» on the title row opens the catalog acts, «عمل من عندك» and
 * the suggestions (periodic/AddActDialog.tsx); `?suggestion=<key>` (a good-deed page, e.g. «عيادة المريض») opens the
 * form on that suggestion. An act of the member's own is edited in the periodic form (name, «نذكّرك به», times); one
 * saved «بلا تذكير» shows no date and never «فات موعده», only «آخر مرة». Reminders only: no commitment tracking,
 * outside the habit limit.
 */
export function PeriodicView() {
  const context = useWirdContext();
  if (!context) return <PracticeLoading />;
  return <PeriodicBody context={context} />;
}

function PeriodicBody({ context }: { context: WirdContext }) {
  const t = useTranslations('practice.periodic');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const { snapshot, today, habits, planDays } = context;
  const { store } = snapshot;
  const params = useSearchParams();
  const asked = params.get('suggestion');
  const router = useRouter();
  const [adding, setAdding] = useState<AddActView | null>(() => (isSuggestionKey(asked) ? asked : null));
  // Closing the dialog opened by `?suggestion=` drops the query, so a reload does not open it again.
  function changeAdding(view: AddActView | null) {
    setAdding(view);
    if (view === null && asked) router.replace('/practice/periodic');
  }
  const [limitOpen, setLimitOpen] = useState<LimitKind | null>(null);
  const [deleting, setDeleting] = useState<Plan | null>(null);
  const planLimits = useMemo(() => limits(store, today, limitOptions(habits)), [store, today, habits]);
  const acts = useMemo(() => activePeriodicActs(store), [store]);
  const nextOf = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const act of periodicActsOnly(store, today, planDays, habits)) if (act.kind === 'habit') map.set(act.id, act.next);
    return map;
  }, [store, today, planDays, habits]);
  const silat = acts.find((a) => a.key === 'silat');
  const others = acts.filter((a) => a.key !== 'silat').flatMap((a) => a.plans.map((plan) => ({ act: a, plan })));
  const silatInfo = PERIODIC_ACTS[0];

  return (
    <div className="section-columns">
      <TitleRow
        className="section-columns-full"
        action={
          <Button icon={<Plus aria-hidden />} onClick={() => setAdding('list')}>
            {t('addAct')}
          </Button>
        }
      >
        <h2 className="text-2xl font-medium">{t('title')}</h2>
        <p className="text-sm leading-7 text-muted-foreground">{t('lead')}</p>
      </TitleRow>

      <section aria-labelledby="act-silat" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-primary-text">
            <HeartHandshake className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col">
            <h3 id="act-silat" className="text-xl font-medium">
              {locale === 'en' ? silatInfo.en : silatInfo.ar}
            </h3>
            <p className="text-sm leading-7 text-muted-foreground">
              {silat && silat.relatives.length > 0 ? t('silatCount', { n: formatDigits(silat.relatives.length) }) : t('silatLead')}
            </p>
          </div>
        </div>
        {silat && silat.plans.length > 0 ? (
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            {silat.plans.map((plan) => (
              <ActRow key={plan.id} plan={plan} next={nextOf.get(plan.id) ?? null} context={context} onDelete={() => setDeleting(plan)} />
            ))}
          </ul>
        ) : null}
        <SilatPeople context={context} />
      </section>

      <SectionDivider />

      <section aria-labelledby="acts-mine" className="flex flex-col gap-3">
        <h3 id="acts-mine" className="text-xl font-medium">
          {t('mineTitle')}
        </h3>
        {others.length === 0 ? (
          <p className="text-sm leading-7 text-muted-foreground">{t('mineEmpty')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            {others.map(({ plan }) => (
              <ActRow key={plan.id} plan={plan} next={nextOf.get(plan.id) ?? null} context={context} onDelete={() => setDeleting(plan)} />
            ))}
          </ul>
        )}
        {planLimits.periodic.count > 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('count', { n: formatDigits(planLimits.periodic.count), max: formatDigits(planLimits.periodic.max) })}
          </p>
        ) : null}
      </section>

      <AddActDialog
        view={adding}
        onViewChange={changeAdding}
        context={context}
        canAdd={() => planLimits.canAdd('periodic')}
        onLimit={() => {
          changeAdding(null);
          setLimitOpen('periodic');
        }}
      />
      <DeleteDialog plan={deleting} habits={habits} onOpenChange={(o) => (o ? undefined : setDeleting(null))} />
      <LimitSheet
        kind={limitOpen ?? 'periodic'}
        open={limitOpen !== null}
        onOpenChange={(open) => (open ? undefined : setLimitOpen(null))}
        limits={planLimits}
        store={store}
        habits={habits}
        today={today}
      />
    </div>
  );
}

/**
 * One act: its next date large (reference), its name and rhythm, «سجّل العمل», «تعديل» (bordered, owner round 8: no borderless button; the periodic form for an act of
 * the member's own, else the habit page) and a trash icon. An act saved «بلا تذكير» has no date: «آخر مرة» only. The
 * next date's Hijri day follows on the line: always for an act on Hijri dates (الأيام البيض), else with «إظهار التاريخ
 * الهجري» (beta notes, 2026-12-19).
 */
export function ActRow({ plan, next, context, onDelete }: { plan: Plan; next: string | null; context: WirdContext; onDelete: () => void }) {
  const t = useTranslations('practice.periodic');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const { today, habits, snapshot } = context;
  const hijriLabel = useHijriLabel();
  const habit = habitOf(plan, habits);
  const words = usePlanWords(plan, habit);
  const doneToday = (plan.log[today] ?? 0) > 0;
  const own = isCustomPeriodic(plan);
  const silent = isSilentAct(plan, notificationPrefsOf(snapshot.prefs));
  const missedDay = useMissedDay(context)(plan);
  const [editing, setEditing] = useState(false);

  function log() {
    if (doneToday) return;
    updateStore((s) => updatePlan(s, plan.id, (p) => logForDay(p, today, 1, today)));
    toast.success(t('loggedToast'), {
      action: { label: t('undo'), onClick: () => updateStore((s) => updatePlan(s, plan.id, (p) => correctLog(p, today, 0))) },
    });
  }

  const when =
    next === null ? t('none') : next < today ? t('overdue') : next === today ? t('today') : next === addDays(today, 1) ? t('tomorrow') : formatGregorian(next, locale, true);
  const interval = own ? ruleIntervalWords(plan.rule) : null;
  const rhythm = interval ? (interval.count === undefined ? t(`interval.${interval.key}`) : t(`interval.${interval.key}`, { count: interval.count, n: formatDigits(interval.count) })) : null;
  const lastDone = silent ? lastDoneOn(plan, today) : null;
  const onHijriDates = (plan.rule ?? habit?.defaultRule)?.kind.startsWith('hijri') ?? false;
  const hijri = next !== null && next >= today && (onHijriDates || snapshot.prefs.showHijri === true) ? hijriLabel(next, snapshot.store.settings.hijriOffset) : null;
  const line = silent
    ? lastDone
      ? t('interval.lastDone', { date: formatGregorian(lastDone, locale, true) })
      : t('interval.neverDone')
    : [when, hijri, rhythm].filter(Boolean).join(' · ');
  const month = next
    ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { month: 'long', timeZone: 'UTC' }).format(
        new Date(Date.UTC(parseDate(next).year, parseDate(next).month - 1, 15)),
      )
    : null;
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center gap-3">
        <span className="flex w-14 shrink-0 flex-col items-center leading-none" aria-hidden>
          {silent ? (
            <span className="text-3xl font-medium text-muted-foreground">–</span>
          ) : (
            <>
              <span className="text-3xl font-medium tabular-nums">{next ? formatDigits(parseDate(next).day) : '–'}</span>
              {month ? <span className="mt-1 text-xs text-muted-foreground">{month}</span> : null}
            </>
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-lg leading-7 font-medium break-words" lang={words.titleLang}>
            {words.title}
          </span>
          <span className="text-sm leading-6 text-muted-foreground">{line}</span>
        </div>
        <Button variant="outline" tone="destructive" size="sm" iconOnly icon={<Trash2 aria-hidden />} aria-label={t('deleteNamed', { title: words.title })} onClick={onDelete} />
      </div>
      <div className="flex items-center gap-3 ps-[4.25rem]">
        <Button
          variant="outline"
          tone="primary"
          size="sm"
          icon={doneToday ? <Check aria-hidden /> : undefined}
          disabled={doneToday}
          aria-label={doneToday ? undefined : t('logNamed', { title: words.title })}
          onClick={log}
        >
          {doneToday ? t('loggedToday') : t('log')}
        </Button>
        {missedDay && !doneToday && !silent ? <FixButton plan={plan} title={words.title} today={today} offer={null} missed={missedDay} habits={habits} /> : null}
        <span className="flex-1" />
        {own ? (
          <Button variant="outline" tone="primary" size="sm" icon={<Pencil aria-hidden />} aria-label={t('editNamed', { title: words.title })} onClick={() => setEditing(true)}>
            {t('edit')}
          </Button>
        ) : (
          <Button asChild variant="outline" tone="primary" size="sm">
            <Link href={`/practice/habits/${plan.id}`}>
              <Pencil aria-hidden />
              {t('edit')}
            </Link>
          </Button>
        )}
      </div>
      {own ? (
        <Dialog open={editing} onOpenChange={setEditing}>
          <DialogContent className="flex max-h-[min(44rem,calc(100dvh-3rem))] flex-col gap-4 sm:max-w-xl">
            <DialogHeader className="pe-8">
              <DialogTitle className="leading-8">{t('form.editTitle')}</DialogTitle>
              <DialogDescription className="leading-7">{t('form.lead')}</DialogDescription>
            </DialogHeader>
            <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1">
              {editing ? <PeriodicActForm context={context} plan={plan} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} /> : null}
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </li>
  );
}
