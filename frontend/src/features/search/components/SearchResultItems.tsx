'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { CommandItem } from '@/components/ui/command';
import { searchTopicHref, snippetRuns } from '@thekra/practice-core';
import type { SearchTextHit, SearchTopicHit } from '@/lib/types/api';
import { cn } from '@/lib/utils';

/** «هود · 11:114» for a verse, «أثر: …» for an athar, the book and number for a hadith. */
function useSourceLine(hit: SearchTextHit): string | null {
  const t = useTranslations('search');
  const arabic = useLocale() !== 'en';
  const { quran } = hit;
  if (hit.type === 'QURAN_VERSE' && quran) {
    const name = arabic ? quran.surahNameAr : quran.surahName || quran.surahNameAr;
    const at = quran.surahNumber && quran.ayahNumber ? `⁦${quran.surahNumber}:${quran.ayahNumber}⁩` : null;
    return [name, at].filter(Boolean).join(' · ') || null;
  }
  if (hit.isAthar) return [t('athar'), hit.atharSpeakerAr].filter(Boolean).join(': ');
  const book = arabic ? hit.sourceNameAr ?? hit.sourceName : hit.sourceName || hit.sourceNameAr;
  return [book, hit.reference?.trim()].filter(Boolean).join('، ') || null;
}

export function SearchTextItem({ hit, onOpen }: { hit: SearchTextHit; onOpen: (href: string) => void }) {
  const source = useSourceLine(hit);
  const isQuran = hit.type === 'QURAN_VERSE';
  const { snippet } = hit;
  return (
    <CommandItem
      value={`text:${hit.id}`}
      onSelect={() => onOpen(`/quotes/${hit.id}`)}
      className="flex-col items-stretch gap-1 rounded-lg! px-3 py-3"
    >
      <p
        lang="ar"
        dir="rtl"
        className={cn('line-clamp-4 text-start', isQuran ? 'font-quran text-lg leading-[2.1]' : 'font-arabic text-base leading-8')}
      >
        {snippet.clippedStart ? '… ' : null}
        {snippetRuns(snippet.text, snippet.highlights).map((run) =>
          run.marked ? (
            <mark key={run.start} className="rounded-sm bg-accent text-primary">
              {run.text}
            </mark>
          ) : (
            <span key={run.start}>{run.text}</span>
          ),
        )}
        {snippet.clippedEnd ? ' …' : null}
      </p>
      {source ? <span className="text-xs text-muted-foreground">{source}</span> : null}
    </CommandItem>
  );
}

export function SearchTopicItem({ hit, onOpen }: { hit: SearchTopicHit; onOpen: (href: string) => void }) {
  const t = useTranslations('search');
  const english = useLocale() === 'en';
  const title = english ? hit.titleEn || hit.titleAr : hit.titleAr;
  const context = english ? hit.contextEn || hit.contextAr : hit.contextAr;
  const Chevron = english ? ChevronRight : ChevronLeft;
  return (
    <CommandItem value={hit.id} onSelect={() => onOpen(searchTopicHref(hit.route))} className="rounded-lg! px-3 py-2.5">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base font-medium">{title}</span>
        <span className="truncate text-xs text-muted-foreground">{[t(`kinds.${hit.kind}`), context].filter(Boolean).join(' · ')}</span>
      </span>
      <Chevron className="text-muted-foreground" aria-hidden />
    </CommandItem>
  );
}

