'use client';

import { useMemo } from 'react';
import { Check, PencilLine, Plus, Sprout } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PERIODIC_ACTS, upsertPlan, type PeriodicActInfo } from '@thekra/practice-core';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/shared/kit/button';
import { QueryErrorState } from '@/components/shared/feedback/QueryErrorState';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { planFromTemplate } from '@/lib/practice/limits';
import { updateStore } from '@/lib/practice/local-store';
import {
  offeredCatalogActs,
  offeredSuggestions,
  SUGGESTION_GROUPS,
  type PeriodicSuggestion,
  type SuggestionGroup,
  type SuggestionKey,
} from '@/lib/practice/periodic-suggestions';
import type { PracticeHabit } from '@/lib/types/practice';
import type { WirdContext } from '../../hooks/useWirdContext';
import { PeriodicActForm } from './PeriodicActForm';

/** What the dialog shows: the list, or the form (a suggestion's, or «عمل من عندك» with `custom`). */
export type AddActView = 'list' | 'custom' | SuggestionKey;

interface AddActDialogProps {
  view: AddActView | null;
  onViewChange: (view: AddActView | null) => void;
  context: WirdContext;
  canAdd: () => boolean;
  onLimit: () => void;
}

/**
 * «أضف عملًا دوريًا» (owner 2026-12-10/11, as the app): the catalog acts (without «ختمة القرآن»، «صيام يوم عرفة»
 * and «صيام عاشوراء»; plans already added keep working), «عمل من عندك», then «أعمال تترك أثرًا في القلب» and «عبادات
 * في الأسبوع والشهر» (the ones not added yet). A suggestion opens the periodic form on its name and rhythm; its quiet
 * «فضلها» opens the good-deed topic with the verified texts, when one exists.
 */
export function AddActDialog({ view, onViewChange, context, canAdd, onLimit }: AddActDialogProps) {
  const t = useTranslations('practice.periodic');
  const formView = view !== null && view !== 'list';
  return (
    <Dialog open={view !== null} onOpenChange={(open) => (open ? undefined : onViewChange(null))}>
      <DialogContent className="flex max-h-[min(44rem,calc(100dvh-3rem))] flex-col gap-4 sm:max-w-xl">
        <DialogHeader className="pe-8">
          <DialogTitle className="leading-8">{view === 'custom' ? t('customTitle') : t('addAct')}</DialogTitle>
          <DialogDescription className="leading-7">{formView ? t('form.lead') : t('remindersOnly')}</DialogDescription>
        </DialogHeader>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1">
          {formView ? (
            <PeriodicActForm
              key={view}
              context={context}
              suggestion={view === 'custom' ? null : view}
              canAdd={canAdd}
              onLimit={onLimit}
              onDone={() => onViewChange(null)}
              onCancel={() => onViewChange('list')}
            />
          ) : (
            <AddActList context={context} canAdd={canAdd} onLimit={onLimit} onOpen={onViewChange} onClose={() => onViewChange(null)} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface AddActListProps {
  context: WirdContext;
  canAdd: () => boolean;
  onLimit: () => void;
  onOpen: (view: AddActView) => void;
  onClose: () => void;
}

function AddActList({ context, canAdd, onLimit, onOpen, onClose }: AddActListProps) {
  const t = useTranslations('practice.periodic');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const { snapshot, today, catalog } = context;
  const plans = snapshot.store.plans;
  const added = new Set(plans.map((p) => p.habitKey));
  const byKey = new Map<string, PracticeHabit>((catalog.data?.habits ?? []).map((h) => [h.key, h]));
  const suggestions = useMemo(() => offeredSuggestions(plans, (key) => t(`suggestions.${key}.title`)), [plans, t]);

  function addAct(info: PeriodicActInfo) {
    const habit = info.templates.map((key) => byKey.get(key)).find((h): h is PracticeHabit => h !== undefined && !h.people);
    if (!habit) return;
    if (!canAdd()) return onLimit();
    updateStore((store) => upsertPlan(store, planFromTemplate(habit, today)));
    toast.success(t('addedToast', { title: locale === 'en' ? info.en : info.ar }));
    onClose();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {catalog.isError ? <QueryErrorState error={catalog.error} onRetry={() => void catalog.refetch()} className="py-4" /> : null}
        <ul className="flex flex-col divide-y divide-border border-y border-border">
          {offeredCatalogActs(PERIODIC_ACTS).map((info) => {
            const isAdded = info.templates.some((k) => added.has(k));
            const available = info.templates.some((k) => byKey.has(k));
            const title = locale === 'en' ? info.en : info.ar;
            return (
              <li key={info.key} className="flex min-h-14 items-center justify-between gap-3 py-2">
                <span className="text-base font-medium">{title}</span>
                {isAdded ? (
                  <span className="inline-flex h-8 items-center gap-1 rounded-full bg-secondary px-3 text-sm font-medium text-primary-text">
                    <Check aria-hidden className="size-4" />
                    {t('added')}
                  </span>
                ) : (
                  <Button
                    variant="outline"
                    tone="primary"
                    size="sm"
                    icon={<Plus aria-hidden />}
                    disabled={!available}
                    aria-label={t('addNamed', { title })}
                    onClick={() => addAct(info)}
                  >
                    {t('addOne')}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        <Button variant="outline" tone="primary" className="self-start" icon={<PencilLine aria-hidden />} onClick={() => onOpen('custom')}>
          {t('customOpen')}
        </Button>
      </div>
      {SUGGESTION_GROUPS.map((group) => (
        <SuggestionList key={group} group={group} items={suggestions.filter((s) => s.group === group)} onPick={onOpen} />
      ))}
    </div>
  );
}

const GROUP_TITLE_KEYS: Readonly<Record<SuggestionGroup, 'heartTitle' | 'worshipTitle'>> = { heart: 'heartTitle', worship: 'worshipTitle' };

function SuggestionList({ group, items, onPick }: { group: SuggestionGroup; items: readonly PeriodicSuggestion[]; onPick: (key: SuggestionKey) => void }) {
  const t = useTranslations('practice.periodic');
  if (items.length === 0) return null;
  const headingId = `suggestions-${group}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className="text-lg font-medium">
        {t(GROUP_TITLE_KEYS[group])}
      </h3>
      <ul className="flex flex-col divide-y divide-border border-y border-border">
        {items.map((s) => (
          <SuggestionRow key={s.key} suggestion={s} onPick={onPick} />
        ))}
      </ul>
    </section>
  );
}

/** The title and its rhythm (a tap opens the form on it), and «فضلها» beside them when a topic page exists. */
function SuggestionRow({ suggestion, onPick }: { suggestion: PeriodicSuggestion; onPick: (key: SuggestionKey) => void }) {
  const t = useTranslations('practice.periodic');
  const title = t(`suggestions.${suggestion.key}.title`);
  const rhythm = t(`suggestions.${suggestion.key}.rhythm`);
  return (
    <li className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onPick(suggestion.key)}
        aria-label={t('addSuggestion', { title, rhythm })}
        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-2.5 text-start transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Sprout aria-hidden className="size-5 shrink-0 text-primary-text" strokeWidth={1.5} />
        <span className="flex min-w-0 flex-col">
          <span className="text-base font-medium">{title}</span>
          <span className="text-sm leading-6 text-muted-foreground">{rhythm}</span>
          {suggestion.note ? <span className="text-sm leading-6 text-muted-foreground">{t(`suggestions.${suggestion.key}.note`)}</span> : null}
        </span>
      </button>
      {suggestion.topic ? (
        <Button asChild variant="outline" tone="primary" size="sm" className="shrink-0">
          <Link href={`/good-deeds/${suggestion.topic}`} aria-label={t('virtueNamed', { title })}>
            {t('virtue')}
          </Link>
        </Button>
      ) : null}
    </li>
  );
}
