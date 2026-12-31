'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Archive, ArchiveRestore, Ellipsis, Lightbulb, Plus, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  ARCHIVE_MAX,
  archivedPlans,
  archiveNote,
  habitAddChoice,
  habitCompletion,
  habitListRows,
  habitMilestones,
  isPeopleRight,
  isSlipsPlan,
  LIMITS,
  shareSuggestion,
  type Plan,
} from '@thekra/practice-core';
import { Link, useRouter } from '@/i18n/navigation';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { CIRCLES_SHOWN } from '@/components/shared/header-menu';
import { Button } from '@/components/shared/kit/button';
import { TitleRow } from '@/components/shared/kit/title-row';
import { SectionDivider } from '@/components/shared/SectionDivider';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatDigits } from '@/lib/format/digits';
import { habitDayPartOf, groupByDayPart } from '@/lib/practice/day-parts';
import { formatGregorian } from '@/lib/practice/format';
import { limitOptions } from '@/lib/practice/limits';
import { habitOf } from '@/lib/practice/plans';
import { planWeekdays } from '@/lib/practice/days';
import { DEFAULT_HABIT_ICON, HABIT_ICONS } from '@/lib/practice/row-icons';
import { usePrayerTimesToday } from '@/lib/practice/screen-stores';
import type { PracticeHabit } from '@/lib/types/practice';
import { useInCircle } from '../../hooks/useInCircle';
import { useWirdContext, type WirdContext } from '../../hooks/useWirdContext';
import { GraduationOffers } from '../hub/HabitStats';
import { useSlipsDetail } from '../hub/AgendaRows';
import { PracticeLoading } from '../PracticeLoading';
import { usePlanWords } from '../plan-words';
import { AddHabitFlow } from '../wird/AddHabitFlow';
import { ArchiveDialog, DeleteDialog, HabitLimitSheet, restoreHabit } from './HabitActions';

/**
 * «عاداتي › عاداتي» (owner 2026-12-11, the app's trial body): the member's habits grouped by the part of the day
 * («الصباح · النهار · المساء», `habitDayPartOf`: the first reminder, prayer anchors with today's prayer times; habits
 * tied to maghrib, isha or sleep stay «المساء»; empty parts left out), each row with its catalog icon, its completion
 * and milestone lines; the line «3 عادات كحد أقصى» and ONE «أضف عادة» on the title row. No «تخفَّف» rows (they live in
 * «توباتي») and no periodic acts (their own tab). Then «الأرشيف» (at most 10, the 3-day note, «أعِدها» / delete), then
 * «أدوات تعينك» with «استراتيجيات العادات». `?add=1` opens «أضف عادة» here and comes back here.
 */
export function HabitsListView() {
  const context = useWirdContext();
  const router = useRouter();
  const params = useSearchParams();
  if (!context) return <PracticeLoading />;
  if (params.get('add') === '1') {
    return <AddHabitFlow context={context} habitKey={params.get('habit')} onClose={() => router.replace('/practice/habits')} />;
  }
  return <HabitsBody context={context} />;
}

function HabitsBody({ context }: { context: WirdContext }) {
  const t = useTranslations('practice.myHabits');
  const router = useRouter();
  const { snapshot, today, habits } = context;
  const { store } = snapshot;
  const opts = limitOptions(habits);
  const plans = useMemo(() => habitListRows(store, null, opts).flatMap((r) => (r.kind === 'habit' ? [r.plan] : [])), [store, opts]);
  const prayer = usePrayerTimesToday();
  const parts = useMemo(() => groupByDayPart(plans, (plan) => habitDayPartOf(plan, prayer)), [plans, prayer]);
  const archived = archivedPlans(store);
  const [archiving, setArchiving] = useState<Plan | null>(null);
  const [deleting, setDeleting] = useState<Plan | null>(null);
  const [limitOpen, setLimitOpen] = useState(false);
  const [restoreAfter, setRestoreAfter] = useState<string | null>(null);
  const full = habitAddChoice(store, today, opts) !== null;

  function add() {
    if (full) setLimitOpen(true);
    else router.push({ pathname: '/practice/habits', query: { add: '1' } });
  }

  function restore(plan: Plan) {
    const ok = restoreHabit(plan.id, today, habits, { kept: t('restoredKept'), reset: t('restoredReset') });
    if (!ok) {
      setRestoreAfter(plan.id);
      setLimitOpen(true);
    }
  }

  return (
    <div className="section-columns">
      <section aria-labelledby="my-habits-title" className="section-columns-full flex flex-col gap-3">
        <TitleRow
          action={
            <Button icon={<Plus aria-hidden />} onClick={add}>
              {t('add')}
            </Button>
          }
        >
          <h2 id="my-habits-title" className="text-2xl font-medium">
            {t('title')}
          </h2>
          <p className="text-sm leading-7 text-muted-foreground">
            {t('limitLine', { max: formatDigits(LIMITS.sapling) })}
            {plans.length > 0 ? ` · ${t('count', { n: formatDigits(plans.length) })}` : null}
          </p>
        </TitleRow>
        <GraduationOffers context={context} />
        {plans.length === 0 ? (
          <div className="flex flex-col items-start gap-2 rounded-2xl border border-dashed border-border p-4">
            <p className="text-muted-foreground">{t('empty')}</p>
          </div>
        ) : (
          <div className="auto-grid gap-x-10 gap-y-4">
            {parts.map(({ part, items }) => (
              <div key={part} className="flex flex-col gap-1 pt-2">
                <h3 id={`habits-part-${part}`} className="text-sm font-medium text-muted-foreground">
                  {t(`parts.${part}`)}
                </h3>
                <ul aria-labelledby={`habits-part-${part}`} className="flex flex-col divide-y divide-border border-b border-border">
                  {items.map((plan) => (
                    <HabitRowItem key={plan.id} plan={plan} context={context} onArchive={() => setArchiving(plan)} onDelete={() => setDeleting(plan)} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <SectionDivider />

      <section aria-labelledby="archive-title" className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="archive-title" className="text-xl font-medium">
            {t('archiveTitle')}
          </h2>
          {archived.length > 0 ? (
            <p className="text-sm leading-7 text-muted-foreground">
              {t('archiveLead', { max: formatDigits(ARCHIVE_MAX), n: formatDigits(archived.length) })}
            </p>
          ) : null}
        </div>
        {archived.length === 0 ? (
          <p className="text-sm leading-7 text-muted-foreground">{t('archiveEmpty')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            {archived.map((plan) => (
              <ArchivedRow key={plan.id} plan={plan} context={context} onRestore={() => restore(plan)} onDelete={() => setDeleting(plan)} />
            ))}
          </ul>
        )}
      </section>

      <SectionDivider />
      <HelpTools />

      <ArchiveDialog plan={archiving} store={store} today={today} habits={habits} onOpenChange={(o) => (o ? undefined : setArchiving(null))} />
      <DeleteDialog plan={deleting} habits={habits} onOpenChange={(o) => (o ? undefined : setDeleting(null))} />
      <HabitLimitSheet
        open={limitOpen}
        onOpenChange={(o) => {
          setLimitOpen(o);
          if (!o) setRestoreAfter(null);
        }}
        store={store}
        today={today}
        habits={habits}
        onFreed={() => {
          setLimitOpen(false);
          if (restoreAfter) {
            const id = restoreAfter;
            setRestoreAfter(null);
            // The place is free now: the restore goes through.
            window.setTimeout(() => restoreHabit(id, today, habits, { kept: t('restoredKept'), reset: t('restoredReset') }), 0);
          } else router.push({ pathname: '/practice/habits', query: { add: '1' } });
        }}
      />
    </div>
  );
}

function useDaysLine(plan: Plan, habit: PracticeHabit | undefined): string | null {
  const t = useTranslations('practice.habitPage');
  const tDays = useTranslations('practice.weekdaysShort');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const days = planWeekdays(plan, habit?.defaultRule);
  if (days === null) return null;
  if (days.length === 7) return t('everyDay');
  return days.map((d) => tDays(`d${d}`)).join(locale === 'ar' ? '، ' : ', ');
}

function HabitRowItem({ plan, context, onArchive, onDelete }: { plan: Plan; context: WirdContext; onArchive: () => void; onDelete: () => void }) {
  const t = useTranslations('practice.myHabits');
  const { today, habits } = context;
  const habit = habitOf(plan, habits);
  const words = usePlanWords(plan, habit);
  const daysLine = useDaysLine(plan, habit);
  // A habit of slips says its target, not «مرة واحدة» (round 9, video #66).
  const slipsTarget = useSlipsDetail(plan, undefined);
  // People's rights are not measured: their row says the days alone.
  const amount = isPeopleRight(plan) ? null : isSlipsPlan(plan) ? slipsTarget : words.amount(plan.amount);
  const completion = habitCompletion(plan, today);
  const milestones = habitMilestones(plan, today);
  // «صحبة» is in the app: the line is the same suggestion as there, without a web page to open (hidden for now).
  const share = useInCircle(CIRCLES_SHOWN) && shareSuggestion(plan, today) !== null;
  const Icon = (plan.habitKey ? HABIT_ICONS[plan.habitKey] : undefined) ?? DEFAULT_HABIT_ICON;
  return (
    <li className="flex items-center gap-2 py-1">
      <Link
        href={`/practice/habits/${plan.id}`}
        className="group flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-3 transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary-text">
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-lg leading-7 font-medium break-words" lang={words.titleLang}>
            {words.title}
          </span>
          <span className="text-sm leading-6 text-muted-foreground">{[amount, daysLine].filter(Boolean).join(' · ')}</span>
          {/* A habit with nothing logged yet shows no «0%» line (round 9, ر13). */}
          {completion && completion.percent > 0 ? (
            <span className="flex items-center gap-2">
              <span aria-hidden className="h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-primary" style={{ inlineSize: `${completion.percent}%` }} />
              </span>
              <span className="shrink-0 text-sm tabular-nums">{t('percent', { n: formatDigits(completion.percent) })}</span>
            </span>
          ) : null}
          {milestones.length > 0 ? (
            <span className="flex flex-wrap gap-1.5">
              {milestones.map((m) => (
                <span key={m.key} className="rounded-full bg-secondary px-2.5 py-0.5 text-sm text-primary-text">
                  {t(`milestones.${m.key}`)}
                </span>
              ))}
              {share ? <span className="px-1 py-0.5 text-sm font-medium text-primary-text">{t('share')}</span> : null}
            </span>
          ) : null}
        </span>
        <DirectionalArrow className="size-4 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100" />
      </Link>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" tone="neutral" size="sm" iconOnly icon={<Ellipsis aria-hidden />} aria-label={t('options', { title: words.title })} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="w-52 p-1.5">
          <DropdownMenuItem className="min-h-11 px-2" onSelect={onArchive}>
            <Archive aria-hidden />
            {t('archive')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" className="min-h-11 px-2" onSelect={onDelete}>
            <Trash2 aria-hidden />
            {t('delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

function ArchivedRow({ plan, context, onRestore, onDelete }: { plan: Plan; context: WirdContext; onRestore: () => void; onDelete: () => void }) {
  const t = useTranslations('practice.myHabits');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const { today, habits } = context;
  const words = usePlanWords(plan, habitOf(plan, habits));
  const note = archiveNote(plan, today);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link href={`/practice/habits/${plan.id}`} className="text-base font-medium break-words hover:underline" lang={words.titleLang}>
          {words.title}
        </Link>
        <span className="text-sm leading-6 text-muted-foreground">
          {t('archivedSince', { date: formatGregorian(plan.pausedOn as string, locale) })} ·{' '}
          {note.resetsIfRestoredToday ? t('willReset') : t('keepsUntil', { date: formatGregorian(note.keepsProgressUntil, locale) })}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <Button variant="outline" tone="primary" size="sm" icon={<ArchiveRestore aria-hidden />} onClick={onRestore}>
          {t('restore')}
        </Button>
        <Button variant="ghost" tone="destructive" size="sm" iconOnly icon={<Trash2 aria-hidden />} aria-label={t('deleteNamed', { title: words.title })} onClick={onDelete} />
      </div>
    </li>
  );
}

/** «أدوات تعينك»: «استراتيجيات العادات» as an ordinary row at the bottom (owner 2026-12-11). */
function HelpTools() {
  const t = useTranslations('practice.myHabits');
  return (
    <section aria-labelledby="help-tools-title" className="flex flex-col gap-3">
      <h2 id="help-tools-title" className="text-xl font-medium">
        {t('toolsTitle')}
      </h2>
      <Link
        href="/practice/strategies"
        className="group flex min-h-16 items-center gap-3 rounded-xl px-2 py-3 transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary-text">
          <Lightbulb className="size-5" strokeWidth={1.75} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-lg leading-7 font-medium">{t('strategiesTitle')}</span>
          <span className="text-sm leading-6 text-muted-foreground">{t('strategiesHint')}</span>
        </span>
        <DirectionalArrow className="size-4 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100" />
      </Link>
    </section>
  );
}
