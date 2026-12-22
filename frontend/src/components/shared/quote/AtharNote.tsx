'use client';

import { useLocale, useTranslations } from 'next-intl';
import { atharSpeakerGenitive } from '@thekra/practice-core';
import type { QuoteDto } from '@/lib/types/api';
import { cn } from '@/lib/utils';

/**
 * «ما الأثر؟» in the words of a book on the science of hadith, quoted exactly, never reworded (project rule: no definition
 * of a Sharia term in our own words). It is the second of the two senses the book gives, the one this site uses for an
 * athar (a saying of a Companion or a Successor). Checked against the scan of the Maktabat al-Ma'arif printing:
 * https://aljam3.com/ar/3359/8191/18. Arabic only: there is no English wording from a source, so English shows none.
 */
const ATHAR_DEFINITION = {
  text: 'ما أُضيف إلى الصحابة والتابعين من أقوال أو أفعال',
  citation: 'محمود الطحان، تيسير مصطلح الحديث، ص 18، وهو أحد قولين ذكرهما في تعريفه',
} as const;

interface AtharNoteProps {
  quote: Pick<QuoteDto, 'atharSpeakerAr' | 'atharAttributionKind'>;
}

/** True when an athar's chip has a note to show: the definition (Arabic) or the speaker. */
export function hasAtharNote(quote: Pick<QuoteDto, 'isAthar' | 'atharSpeakerAr'>, arabic: boolean): boolean {
  return Boolean(quote.isAthar) && (arabic || Boolean(quote.atharSpeakerAr?.trim()));
}

/**
 * What the «أثر» chip opens, above the books (beta notes, 2026-12): what an athar is, then whose saying this one is.
 * Athar carry no grade in our data, so none is shown.
 */
export function AtharNote({ quote }: AtharNoteProps) {
  const t = useTranslations('quote.atharNote');
  const arabic = useLocale() === 'ar';
  const speaker = quote.atharSpeakerAr?.trim() || null;
  const speakerKey = quote.atharAttributionKind === 'NARRATED' ? 'narrated' : 'said';
  if (!arabic && !speaker) return null;
  return (
    <div
      className={cn(
        'flex flex-col gap-2 text-[0.8125rem] leading-relaxed text-foreground md:text-[0.875rem]',
        arabic && 'font-arabic-ui',
      )}
    >
      {arabic ? (
        <figure className="flex flex-col gap-1">
          <p className="font-medium">{t('title')}</p>
          <blockquote>«{ATHAR_DEFINITION.text}»</blockquote>
          <figcaption className="text-muted-foreground">{ATHAR_DEFINITION.citation}</figcaption>
        </figure>
      ) : null}
      {speaker ? (
        <p>
          {t.rich(speakerKey, {
            speaker: arabic && speakerKey === 'said' ? atharSpeakerGenitive(speaker) : speaker,
            // The speaker's name is Arabic in both languages: isolated, so an English line keeps its order.
            name: (chunks) => (
              <bdi lang="ar" dir="rtl" className="font-arabic-ui">
                {chunks}
              </bdi>
            ),
          })}
        </p>
      ) : null}
    </div>
  );
}
