'use client';

import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { activePrograms, dayStateOn, dayStatesFor, setDayState, type DayStateView, type Store } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { updateStore } from '@/lib/practice/local-store';
import { cn } from '@/lib/utils';
import { GeneralExcuse } from './ExcuseNote';

/** Long enough to read the state's message (one or two sentences). */
const MESSAGE_MS = 6000;

/**
 * The day's state in words. An excused day whose reason is not known here (`DayStateView.legacy`), and a legal bar
 * outside «فرائضي», are «يوم عذر» alone.
 */
export function useDayStateName(): (view: DayStateView) => string {
  const t = useTranslations('practice.dayState.states');
  return (view) => t(view.state === 'shari' || (view.legacy && view.excused) ? 'excused' : view.state);
}

/**
 * «حال يومي» (round 6, C-01r; glossary `day-state`): ONE button beside the day's title that opens a list — يوم عادي ·
 * مرض شديد · انشغالات طارئة · سفر (practice-core `dayStatesFor`, `setDayState`; the
 * round-5 «يوم ثقيل» / «عذر» data keeps its meaning). «مانع شرعي» is not in it: it is a woman's own, on «فرائضي».
 * A hard state asks each habit only its «القدر الأدنى»; the gentle line under the title says so ({@link DayStateLine}).
 * The button names the state that is on. Choosing shows the state's own short message (owner 2026-12-21): a welcome back
 * to a normal day, ease on a hard one.
 */
export function DayStateMenu({ store, today }: { store: Store; today: string }) {
  const t = useTranslations('practice.dayState');
  const [open, setOpen] = useState(false);
  const view = dayStateOn(store, today);
  const name = useDayStateName()(view);
  // An excused day with no known reason checks none of the reasons, so one can still be chosen.
  const chosen = view.legacy && view.excused ? null : view.state;
  const states = dayStatesFor(store.settings).filter((state) => state !== 'shari');
  if (store.plans.length === 0) return null;

  function choose(state: (typeof states)[number]) {
    updateStore((s) => setDayState(s, today, state, today));
    toast.success(t(`messages.${state}`), { duration: MESSAGE_MS });
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          tone={view.state === 'normal' ? 'neutral' : 'primary'}
          size="sm"
          aria-label={view.state === 'normal' ? t('label') : t('labelWith', { state: name })}
          data-tour="dayState"
        >
          {view.state === 'normal' ? t('label') : name}
          <ChevronDown aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-1 p-2">
        <p className="px-3 pt-1 pb-2 text-sm leading-6 text-muted-foreground">{t('question')}</p>
        <ul role="radiogroup" aria-label={t('label')} className="flex flex-col gap-1">
          {states.map((state) => {
            const on = chosen === state;
            return (
              <li key={state}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setOpen(false);
                      if (!on) choose(state);
                    }}
                    className={cn(
                      'flex min-h-11 w-full items-start gap-3 rounded-lg px-3 py-2.5 text-start transition-colors hover:bg-muted',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                      on && 'bg-secondary',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border-2',
                        on ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                      )}
                    >
                      {on ? <Check className="size-3" strokeWidth={3} /> : null}
                    </span>
                    <span className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium">{t(`states.${state}`)}</span>
                      <span className="text-xs leading-5 text-muted-foreground">{t(`hints.${state}`)}</span>
                    </span>
                  </button>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/**
 * The line of a hard day, under the day's title: an excused day says its message with its hadith ({@link GeneralExcuse}; a
 * legal bar says its own on «فرائضي» alone), a crowded one «سامح نفسك اليوم…» and the minimum; for a running «تخفَّف» program a firm and kind line instead of
 * forgiveness (never «سامح نفسك» about a sin), generic. The same words as the app.
 */
export function DayStateLine({ store, today }: { store: Store; today: string }) {
  const t = useTranslations('practice.dayState');
  const view = dayStateOn(store, today);
  if (view.state === 'normal') return null;
  const lighten = activePrograms(store.programs).length > 0;
  if (view.state === 'shari' && !lighten) return null;
  return (
    <div role="status" className="flex flex-col gap-1 rounded-2xl border border-primary/30 bg-secondary/60 px-4 py-3 text-sm leading-7">
      {view.state === 'shari' ? null : view.excused ? <GeneralExcuse /> : <p>{t('gentle')}</p>}
      {lighten ? <p className="text-muted-foreground">{t('gentleLighten')}</p> : null}
    </div>
  );
}
