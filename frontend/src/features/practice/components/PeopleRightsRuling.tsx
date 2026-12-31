'use client';

import { useId } from 'react';
import { useLocale } from 'next-intl';
import { cn } from '@/lib/utils';
import type { QuotedRuling } from '@/lib/types/practice';

interface PeopleRightsRulingProps {
  ruling: QuotedRuling;
  className?: string;
}

/**
 * How repentance from a sin in people's rights is made (owner, round 8: S2): our one intro line, then an-Nawawi's words
 * quoted as they are in «رياض الصالحين» (باب التوبة) with the source under them (sin-programs.yaml).
 */
export function PeopleRightsRuling({ ruling, className }: PeopleRightsRulingProps) {
  const english = useLocale() === 'en';
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cn('flex flex-col gap-3', className)}>
      <h3 id={titleId} className="text-lg font-medium">{english ? ruling.titleEn : ruling.titleAr}</h3>
      <p className="leading-8">{english ? ruling.introEn : ruling.introAr}</p>
      <RulingQuote ruling={ruling} />
    </section>
  );
}

/** The scholar's words as they are, with their source under them. */
export function RulingQuote({ ruling }: { ruling: Pick<QuotedRuling, 'textAr' | 'textEn' | 'sourceAr' | 'sourceEn'> }) {
  const english = useLocale() === 'en';
  return (
    <figure className="flex flex-col gap-2 border-s-2 border-primary ps-4">
      <blockquote className="text-lg leading-9 whitespace-pre-line">{english ? ruling.textEn : ruling.textAr}</blockquote>
      <figcaption className="text-sm text-muted-foreground">{english ? ruling.sourceEn : ruling.sourceAr}</figcaption>
    </figure>
  );
}
