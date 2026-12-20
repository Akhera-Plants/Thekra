'use client';

import { useState } from 'react';
import { Ellipsis, EyeOff } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  FARD_EVIDENCE,
  FARD_LABELS,
  FARD_PRAYERS,
  FARD_STATUSES,
  fardEarlyVerseOf,
  fardOn,
  setFard,
  setFardTracking,
  type FardPrayer,
  type FardStatus,
  type Store,
} from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { TextSourceLine } from '@/components/shared/quote/TextSourceLine';
import { TitleRow } from '@/components/shared/kit/title-row';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { updateStore } from '@/lib/practice/local-store';
import { PRAYER_ICONS } from '@/lib/practice/row-icons';
import { usePracticeEvidence } from '../../hooks/usePracticeEvidence';
import { EvidenceButton } from '../EvidenceButton';
import { FardMarkButton } from './FardMarkButton';
import { QadaSection } from './QadaSection';

/**
 * «الفرائض» (round 5, F-05 a; round 6 adds «قضاء الفوائت» under the rows): opt-in rows of the five prayers on «ورد اليوم», each with «أول وقتها», «في وقتها» and
 * «قضاء» (2026-12; a second tap clears it). Marking a prayer within its time is acknowledged on its button (FardMarkButton). Not a habit: outside the limit of 3 and the streak. The evidence opens behind «المعينات»; the section's
 * «⋯» hides it again (the marks are kept). Turned on from «أضف» or «فرائضي». Each prayer carries its icon (row-icons.ts).
 * «فرائضي» draws «قضاء الصلوات» as a section of its own (`showQada={false}`).
 * «أول وقتها» (2026-12-19) answers with the whole row: a light crosses it in reading direction, the prayer's icon rises,
 * and a verse on hastening (Taha 20:84 or al-Mu'minun 23:61, by Quote id) stays under the row until another prayer is
 * marked. Under reduced motion only the verse shows.
 */
interface IFardSectionProps {
  store: Store;
  today: string;
  showQada?: boolean;
}

export function FardSection({ store, today, showQada = true }: IFardSectionProps) {
  const t = useTranslations('practice.fard');
  const lang = useLocale() === 'en' ? 'en' : 'ar';
  const labels = FARD_LABELS[lang];
  const marks = fardOn(store, today);
  // The prayer whose button was just tapped, with a tap count: only that button plays its moment, once per tap.
  const [lastTap, setLastTap] = useState<{ prayer: FardPrayer; tap: number } | null>(null);
  const earlyPrayer = lastTap && marks[lastTap.prayer] === 'early' ? lastTap.prayer : null;
  const verseId = earlyPrayer ? fardEarlyVerseOf(earlyPrayer, today) : null;
  const verses = usePracticeEvidence(verseId ? [verseId] : []);
  const verse = verses.data?.find((q) => q.id === verseId);

  function mark(prayer: FardPrayer, status: FardStatus) {
    const next = marks[prayer] === status ? null : status;
    updateStore((s) => setFard(s, { date: today, prayer, status: next, today }));
    setLastTap((prev) => (next === null ? null : { prayer, tap: (prev?.tap ?? 0) + 1 }));
  }

  return (
    <section aria-labelledby="fard-title" className="flex flex-col gap-3">
      <TitleRow
        action={
          <div className="flex items-center gap-2">
            <EvidenceButton ids={FARD_EVIDENCE} deed={labels.title} />
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" tone="neutral" size="sm" iconOnly icon={<Ellipsis aria-hidden />} aria-label={t('options')} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={6} className="w-56 p-1.5">
                <DropdownMenuItem
                  className="min-h-11 px-2"
                  onSelect={() => {
                    updateStore((s) => setFardTracking(s, false));
                    toast.success(t('hidden'));
                  }}
                >
                  <EyeOff aria-hidden />
                  {t('hide')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      >
        <h2 id="fard-title" className="text-2xl font-medium">
          {labels.title}
        </h2>
      </TitleRow>
      <ul className="flex flex-col divide-y divide-border border-b border-border">
        {FARD_PRAYERS.map((prayer) => {
          const Icon = PRAYER_ICONS[prayer];
          const earlyTap = earlyPrayer === prayer ? lastTap?.tap : undefined;
          return (
            <li key={prayer} className="relative flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5">
              {earlyTap !== undefined ? <span key={`sweep-${earlyTap}`} aria-hidden className="fard-row__sweep" /> : null}
              <span className="flex items-center gap-3 text-base font-medium">
                <Icon key={earlyTap === undefined ? 'icon' : `icon-${earlyTap}`} aria-hidden data-celebrate={earlyTap === undefined ? undefined : 'early'} className="fard-row__icon size-6 shrink-0 text-primary-text" strokeWidth={1.5} />
                {labels.prayers[prayer]}
              </span>
              <div role="group" aria-label={labels.prayers[prayer]} className="flex flex-wrap gap-2">
                {FARD_STATUSES.map((status) => (
                  <FardMarkButton
                    key={status}
                    status={status}
                    label={t(status)}
                    selected={marks[prayer] === status}
                    celebrateTap={lastTap?.prayer === prayer ? lastTap.tap : null}
                    onPress={(chosen) => mark(prayer, chosen)}
                  />
                ))}
              </div>
              {earlyTap !== undefined && verse ? (
                <figure className="fard-row__verse flex basis-full flex-col gap-1">
                  <p className="text-base leading-8 text-primary-text">
                    <span lang="ar" dir="rtl" className="font-quran">
                      {verse.textAr}
                    </span>
                  </p>
                  <figcaption>
                    <TextSourceLine quote={verse} />
                  </figcaption>
                </figure>
              ) : null}
            </li>
          );
        })}
      </ul>
      {/* «قضاء الصلوات» (round 6 §5): old prayers owed, inside «الفرائض» on «الكل». */}
      {showQada ? (
        <div className="pt-3">
          <QadaSection store={store} today={today} />
        </div>
      ) : null}
    </section>
  );
}
