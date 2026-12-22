'use client';

import { useTranslations } from 'next-intl';
import { usePracticeEvidence } from '../../hooks/usePracticeEvidence';
import { EvidenceQuotes } from '../EvidenceQuotes';
import { StoryNote } from '../hub/KnowledgeCards';

/** «هذا أمر كتبه الله على بنات آدم» and «حبسهم العذر» (صحيح البخاري), public Quote ids. */
const EXCUSE_HADITH = { shari: '9566d563-21d6-4939-bead-6824dcb9b37d', general: '6780de76-d2ee-453e-bb59-6a5c1aec1cf9' } as const;
const EXCUSE_HADITH_IDS = Object.values(EXCUSE_HADITH);

/** Always both hadith in one request, whatever the excuse: the server never learns the reason from what is asked. */
export function useExcuseHadith() {
  return usePracticeEvidence(EXCUSE_HADITH_IDS);
}

/** Any excuse but a legal bar: a hope and never a promise of reward, with its hadith behind the info button. */
export function GeneralExcuse() {
  const t = useTranslations('practice.dayState.excuse');
  const quote = useExcuseHadith().data?.find((q) => q.id === EXCUSE_HADITH.general);
  return quote ? <StoryNote label={t('general')} quote={quote} /> : <p>{t('general')}</p>;
}

/** A legal bar, on «فرائضي» alone: its message in the feminine, its hadith, and that its reason stays on this device. */
export function ShariExcuse() {
  const t = useTranslations('practice.dayState.excuse');
  const quote = useExcuseHadith().data?.find((q) => q.id === EXCUSE_HADITH.shari);
  return (
    <>
      <p className="text-base leading-8">{t('shari')}</p>
      {quote ? <EvidenceQuotes ids={[quote.id]} quotes={[quote]} /> : null}
      <p className="text-sm leading-7 text-muted-foreground">{t('private')}</p>
    </>
  );
}
