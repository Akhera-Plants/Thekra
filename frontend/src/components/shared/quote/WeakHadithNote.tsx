'use client';

import { useLocale, useTranslations } from 'next-intl';
import { WEAK_HADITH_METHOD } from '@thekra/practice-core';
import { cn } from '@/lib/utils';

/**
 * What the «حديث نبوي» chip of a weak hadith opens, above the books (owner, 2026-12-22): where we mention such a hadith,
 * then the scholars' method in their own words. Arabic only: there is no English wording from a source, so English shows
 * the first line alone.
 */
export function WeakHadithNote() {
  const t = useTranslations('quote.weakNote');
  const arabic = useLocale() === 'ar';
  return (
    <div
      className={cn(
        'flex flex-col gap-3 text-[0.8125rem] leading-relaxed text-foreground md:text-[0.875rem]',
        arabic && 'font-arabic-ui',
      )}
    >
      <p className="font-medium">{t('lead')}</p>
      {arabic
        ? WEAK_HADITH_METHOD.map(({ text, citation }) => (
            <figure key={citation} className="flex flex-col gap-1">
              <blockquote>{text}</blockquote>
              <figcaption className="text-muted-foreground">{citation}</figcaption>
            </figure>
          ))
        : null}
    </div>
  );
}
