'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/shared/kit/button';
import { parseWordMeanings, type WordMeaning } from '@/lib/texts/word-meanings';
import { renderExplanationText } from '../lib/quranic-spans';
import { LONG_PREVIEW_CHARS, type ExplanationRow } from '../lib/tabs';

/** The first pairs that fit the preview budget (at least one), so a long list opens like a long paragraph does. */
function previewCount(pairs: WordMeaning[]): number {
  let used = 0;
  for (let index = 0; index < pairs.length; index += 1) {
    used += pairs[index].term.length + pairs[index].meaning.length;
    if (used > LONG_PREVIEW_CHARS) return Math.max(index, 1);
  }
  return pairs.length;
}

/**
 * «معاني الكلمات» as a definition list (owner round 7): each word on its own line, the word in the site's green and a
 * heavier weight, its meaning under it.
 */
function WordMeaningsList({ pairs }: { pairs: WordMeaning[] }) {
  return (
    <dl dir="rtl" lang="ar" className="flex max-w-reading flex-col gap-5 font-arabic-ui">
      {pairs.map((pair, index) => (
        <div key={`${index}-${pair.term}`} className="flex flex-col gap-0.5">
          <dt className="text-base font-semibold leading-[1.8] text-primary-text">{pair.term}</dt>
          <dd className="text-base leading-[1.9]">{renderExplanationText(pair.meaning)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** `hideCaption`: a caption equal to it is not repeated (the reader already titles each source). */
export function StudyReading({ rows, hideCaption }: { rows: ExplanationRow[]; hideCaption?: string }) {
  const t = useTranslations('studyPanel');
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);

  if (rows.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-6">
      {rows.map((row) => {
        const arabic = row.languageCode === 'ar' || /[\u0600-\u06FF]/.test(row.text);
        const pairs = row.kind === 'GHARIB' && arabic ? parseWordMeanings(row.text) : null;
        const previewPairs = pairs ? previewCount(pairs) : 0;
        const long = pairs ? previewPairs < pairs.length : row.text.length > LONG_PREVIEW_CHARS;
        const visiblePairs = pairs && long && !expanded ? pairs.slice(0, previewPairs) : pairs;
        const shown =
          long && !expanded ? `${row.text.slice(0, LONG_PREVIEW_CHARS).trimEnd()}…` : row.text;
        const caption =
          arabic
            ? (row.reference ?? row.source.nameAr ?? row.source.name)
            : (row.source.name || row.reference || '');

        return (
          <figure key={row.id} className="flex flex-col gap-3">
            {visiblePairs ? (
              <WordMeaningsList pairs={visiblePairs} />
            ) : (
              <blockquote
                dir={arabic ? 'rtl' : 'ltr'}
                lang={arabic ? 'ar' : 'en'}
                className={
                  arabic
                    ? 'max-w-reading font-arabic-ui text-base leading-[1.9]'
                    : 'max-w-reading font-english text-[1.0312rem] leading-[1.75] md:text-[1.0625rem]'
                }
              >
                {renderExplanationText(shown)}
              </blockquote>
            )}
            {long ? (
              <Button
                type="button"
                variant="ghost"
                tone="neutral"
                size="sm"
                className="self-start"
                onClick={() => setExpanded((value) => !value)}
              >
                {expanded ? t('readLess') : t('readMore')}
              </Button>
            ) : null}
            {caption && caption !== hideCaption ? (
              <figcaption
                dir={/[\u0600-\u06FF]/.test(caption) ? 'rtl' : 'ltr'}
                lang={/[\u0600-\u06FF]/.test(caption) ? 'ar' : locale}
                className="text-sm text-muted-foreground"
              >
                {caption}
              </figcaption>
            ) : null}
          </figure>
        );
      })}
    </div>
  );
}
