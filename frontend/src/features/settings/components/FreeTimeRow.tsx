'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ChevronDown, Hourglass } from 'lucide-react';
import { updateSettings } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { FreeMinutesField } from '@/features/practice/components/add/FreeMinutesField';
import { useMinutesText } from '@/features/practice/hooks/useMinutesText';
import { usePracticeStore } from '@/features/practice/hooks/usePracticeStore';
import { updateStore } from '@/lib/practice/local-store';
import { cn } from '@/lib/utils';

/**
 * «وقتك الحرّ في اليوم» (owner 2026-12-21): the one place to change the free minutes asked with the first habit, which
 * «أضف عادة» weighs the habits' time against. Shaped like «القارئ»: a tap opens the slider of «أضف» (owner notes on
 * #56), and «احفظ» keeps the minutes.
 */
export function FreeTimeRow() {
  const t = useTranslations('settings.freeTime');
  const minutes = useMinutesText();
  const snapshot = usePracticeStore();
  const [open, setOpen] = useState(false);
  // The slider's value while the popover is open; saved only with «احفظ», not on every step of a drag.
  const [draft, setDraft] = useState<number | null>(null);
  if (!snapshot) return null;
  const free = snapshot.store.settings.freeMinutesPerDay ?? null;
  const value = free === null ? t('unset') : minutes(free);

  function handleOpenChange(next: boolean) {
    setDraft(free);
    setOpen(next);
  }

  function save() {
    if (draft !== null && draft !== free) {
      updateStore((store) => updateSettings(store, { freeMinutesPerDay: draft }));
      toast.success(t('saved', { time: minutes(draft) }));
    }
    setOpen(false);
  }

  return (
    <li>
      <Popover open={open} onOpenChange={handleOpenChange}>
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
        <PopoverContent align="end" className="flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 p-4">
          <FreeMinutesField label={t('question')} value={draft} onChange={setDraft} />
          <p className="text-sm leading-6 text-muted-foreground">{t('hint')}</p>
          <Button size="sm" className="self-start" disabled={draft === null || draft === free} onClick={save}>
            {t('save')}
          </Button>
        </PopoverContent>
      </Popover>
    </li>
  );
}
