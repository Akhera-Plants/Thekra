'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Check, ChevronDown, Hourglass } from 'lucide-react';
import { FREE_MINUTE_CHOICES, updateSettings } from '@thekra/practice-core';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useMinutesText } from '@/features/practice/components/add/AddFields';
import { usePracticeStore } from '@/features/practice/hooks/usePracticeStore';
import { formatDigits } from '@/lib/format/digits';
import { updateStore } from '@/lib/practice/local-store';
import { cn } from '@/lib/utils';

/**
 * «وقتك الحرّ في اليوم» (owner 2026-12-21): the one place to change the free minutes asked with the first habit, which
 * «أضف عادة» weighs the habits' time against. Shaped like «القارئ»: a tap opens the choices; choosing saves at once.
 * The choices are numbers under the question that names the minutes, as in «أضف» (owner round 8, W3).
 */
export function FreeTimeRow() {
  const t = useTranslations('settings.freeTime');
  const minutes = useMinutesText();
  const questionId = useId();
  const snapshot = usePracticeStore();
  const [open, setOpen] = useState(false);
  if (!snapshot) return null;
  const free = snapshot.store.settings.freeMinutesPerDay ?? null;
  const value = free === null ? t('unset') : minutes(free);

  function choose(m: number) {
    if (m !== free) {
      updateStore((store) => updateSettings(store, { freeMinutesPerDay: m }));
      toast.success(t('saved', { time: minutes(m) }));
    }
    setOpen(false);
  }

  return (
    <li>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`${t('label')}: ${value}`}
            className="flex min-h-16 w-full items-center gap-3 py-2 text-start transition-colors hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Hourglass aria-hidden className="size-5 shrink-0 text-primary-text" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-base">{t('label')}</span>
              <span className="truncate text-sm text-muted-foreground">{value}</span>
            </span>
            <ChevronDown aria-hidden className={cn('size-4 text-muted-foreground transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-2">
          <p id={questionId} className="px-2 pt-1 text-sm font-medium leading-6">
            {t('question')}
          </p>
          <p className="px-2 pb-2 text-sm leading-6 text-muted-foreground">{t('hint')}</p>
          <div role="radiogroup" aria-labelledby={questionId} className="flex flex-col">
            {FREE_MINUTE_CHOICES.map((m) => {
              const on = m === free;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => choose(m)}
                  className="flex min-h-11 items-center gap-2 rounded-md px-2 text-start text-[15px] hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-checked:font-medium aria-checked:text-primary-text"
                >
                  <Check aria-hidden className={cn('size-4 shrink-0', !on && 'invisible')} />
                  <span className="tabular-nums">{formatDigits(m)}</span>
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </li>
  );
}
