'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { getQuote } from '@/lib/api/quotes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { QuoteDto } from '@/lib/types/api';
import { excerptOf, quoteLine } from '../../lib/notification-texts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface IPickedQuote {
  id: string;
  excerpt: string;
  /** `{quote}` written out for the preview. */
  line: string;
}

interface IQuoteExcerptPickerProps {
  value: IPickedQuote | null;
  onChange: (quote: IPickedQuote | null) => void;
}

/**
 * An excerpt of a library verse or hadith, chosen word by word from its stored text (first word, then last), so it is
 * letter for letter what the library holds; the server checks it again and accepts only published verses and
 * sahih/hasan hadith.
 */
export function QuoteExcerptPicker({ value, onChange }: IQuoteExcerptPickerProps) {
  const t = useTranslations('admin.notifications.editor');
  const [idInput, setIdInput] = useState(value?.id ?? '');
  const [lookupId, setLookupId] = useState<string | null>(value?.id ?? null);
  const [first, setFirst] = useState<number | null>(null);
  const quote = useQuery({
    queryKey: ['admin', 'notification-texts', 'quote', lookupId],
    // The public read: only a published text can be quoted (the server applies the stricter rule on save).
    queryFn: () => getQuote(lookupId as string),
    enabled: lookupId !== null,
    select: (r) => r.data,
  });
  const words = quote.data ? [...quote.data.textAr.matchAll(/\S+/g)].map((m) => m[0]) : [];

  function pick(index: number, q: QuoteDto) {
    if (first === null) {
      setFirst(index);
      const excerpt = excerptOf(q.textAr, index, index);
      onChange({ id: q.id, excerpt, line: quoteLine(q, excerpt) });
      return;
    }
    const excerpt = excerptOf(q.textAr, first, index);
    onChange({ id: q.id, excerpt, line: quoteLine(q, excerpt) });
    setFirst(null);
  }

  return (
    <fieldset className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <legend className="px-1 text-sm font-medium">{t('quote')}</legend>
      <p className="text-xs text-muted-foreground">{t('quoteId')}</p>
      <div className="flex gap-2">
        <Input dir="ltr" className="font-mono text-xs" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" aria-label={t('quoteId')} value={idInput} onChange={(e) => setIdInput(e.target.value.trim())} />
        <Button type="button" variant="outline" disabled={!UUID.test(idInput)} onClick={() => setLookupId(idInput.toLowerCase())}>
          {t('loadQuote')}
        </Button>
      </div>
      {quote.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t('quoteNotFound')}
        </p>
      ) : null}
      {quote.data ? (
        <>
          <p className="text-xs text-muted-foreground">{t('pickWords')}</p>
          <p dir="rtl" lang="ar" className="flex flex-wrap gap-1 font-quran text-lg leading-9">
            {words.map((word, i) => {
              const selected = value?.id === quote.data.id && isInside(quote.data.textAr, value.excerpt, i);
              return (
                <button
                  // Words repeat inside a verse: the position is the identity.
                  key={`${i}-${word}`}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => pick(i, quote.data)}
                  className={cn('rounded px-1 hover:bg-muted', selected && 'bg-primary/15 text-primary-text', first === i && 'ring-2 ring-primary')}
                >
                  {word}
                </button>
              );
            })}
          </p>
        </>
      ) : null}
      {value ? (
        <div className="flex items-start gap-2 text-sm">
          <span dir="rtl" lang="ar" className="flex-1 font-arabic-ui">
            {value.line}
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            <X data-icon="inline-start" aria-hidden />
            {t('removeQuote')}
          </Button>
        </div>
      ) : null}
    </fieldset>
  );
}

/** True when word `index` of `text` lies inside the chosen excerpt (the first occurrence of it). */
function isInside(text: string, excerpt: string, index: number): boolean {
  const start = text.indexOf(excerpt);
  if (start < 0 || !excerpt) return false;
  const word = [...text.matchAll(/\S+/g)][index];
  return word !== undefined && word.index >= start && word.index < start + excerpt.length;
}
