'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ChevronDown, CircleUserRound } from 'lucide-react';
import { GENDERS, updateSettings, type Gender } from '@thekra/practice-core';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ChoiceChips } from '@/features/practice/components/steps/Chips';
import { usePracticeStore } from '@/features/practice/hooks/usePracticeStore';
import { updateStore } from '@/lib/practice/local-store';
import { cn } from '@/lib/utils';

/** «الجنس» (owner, round 10): what «فرائضي» asks once, changed here. Shaped like «القارئ». */
export function GenderRow() {
  const t = useTranslations('settings.gender');
  const snapshot = usePracticeStore();
  const [open, setOpen] = useState(false);
  if (!snapshot) return null;
  const { gender } = snapshot.store.settings;
  const value = t(gender ?? 'unset');

  function choose(next: Gender) {
    updateStore((s) => updateSettings(s, { gender: next }));
    toast.success(t('saved'));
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
            <CircleUserRound aria-hidden className="size-5 shrink-0 text-primary-text" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-base">{t('label')}</span>
              <span className="truncate text-sm text-muted-foreground">{value}</span>
            </span>
            <ChevronDown aria-hidden className={cn('size-4 text-muted-foreground transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(20rem,calc(100vw-2rem))] p-4">
          <ChoiceChips legend={t('label')} hideLegend options={GENDERS.map((g) => ({ value: g, label: t(g) }))} value={gender ?? null} onChange={choose} />
        </PopoverContent>
      </Popover>
    </li>
  );
}
