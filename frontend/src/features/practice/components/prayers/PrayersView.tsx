'use client';

import { ListChecks, Undo2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { dayStatesFor, FARD_LABELS, fardAskedOn, fardEnabled, setDayState, setFardTracking, type Store } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { TitleRow } from '@/components/shared/kit/title-row';
import { SectionDivider } from '@/components/shared/SectionDivider';
import { updateStore } from '@/lib/practice/local-store';
import { useWirdContext, type WirdContext } from '../../hooks/useWirdContext';
import { PracticeLoading } from '../PracticeLoading';
import { ShariExcuse, useExcuseHadith } from '../wird/ExcuseNote';
import { FardSection } from '../wird/FardSection';
import { QadaSection } from '../wird/QadaSection';
import { FastingQadaSection } from './FastingQadaSection';
import { GenderAsk } from './GenderAsk';

/**
 * «عاداتي › فرائضي» (owner 2026-12-11, the app's trial «فرائضي»). Owner round 8 (R6, R8): three sections of one shape
 * (title, its one action opposite it, a short line), ordered by weight and use: the five prayers of each day across the
 * page, then what is made up side by side on a wide screen (no empty cell): «قضاء الصلوات» and «قضاء الصيام», all synced with
 * the account (a guest reads at the top that it is kept in this browser: GuestSignInReminder). No prayer times here
 * (they stay in the settings). «فرائض دورية» («صلاة الجمعة») left this page (owner, after round 8): an added one stays
 * in «الأعمال الدورية». Round 10: the page asks once whether the member is a man or a woman; a woman may say «عندي مانع
 * شرعي», and that day asks for no prayer.
 */
export function PrayersView() {
  const context = useWirdContext();
  if (!context) return <PracticeLoading />;
  return <PrayersBody context={context} />;
}

function PrayersBody({ context }: { context: WirdContext }) {
  const { snapshot, today } = context;
  const { store, prefs } = snapshot;
  // Asked of everyone here, so that asking for it later tells the server nothing.
  useExcuseHadith();
  return (
    <div className="section-columns">
      {store.settings.gender === undefined && !prefs.genderAskedLater ? (
        <div className="section-columns-full">
          <GenderAsk />
        </div>
      ) : null}
      <div className="section-columns-full">{fardEnabled(store) ? <FardDay store={store} today={today} /> : <FardOff />}</div>
      <SectionDivider />
      <QadaSection store={store} today={today} headingLevel={2} />
      <SectionDivider />
      <FastingQadaSection store={store} today={today} />
    </div>
  );
}

interface IFardDayProps {
  store: Store;
  today: string;
}

/** Today's five prayers, with «عندي مانع شرعي» for a woman; on such a day its message in their place, and «تراجع». */
function FardDay({ store, today }: IFardDayProps) {
  const t = useTranslations('practice.fard');
  const tToday = useTranslations('practice.today');
  const labels = FARD_LABELS[useLocale() === 'en' ? 'en' : 'ar'];
  if (fardAskedOn(store, today)) {
    return (
      <div className="flex flex-col gap-4">
        <FardSection store={store} today={today} showQada={false} />
        {dayStatesFor(store.settings).includes('shari') ? (
          <Button variant="outline" tone="neutral" className="self-start" onClick={() => updateStore((s) => setDayState(s, today, 'shari', today))}>
            {t('excused')}
          </Button>
        ) : null}
      </div>
    );
  }
  return (
    <section aria-labelledby="fard-title" className="flex flex-col items-start gap-3">
      <h2 id="fard-title" className="text-2xl font-medium">
        {labels.title}
      </h2>
      <div role="status" className="flex max-w-reading flex-col gap-3">
        <ShariExcuse />
      </div>
      <Button variant="outline" tone="neutral" icon={<Undo2 aria-hidden />} onClick={() => updateStore((s) => setDayState(s, today, 'normal', today))}>
        {tToday('undo')}
      </Button>
    </section>
  );
}

/** The five prayers while the member keeps them hidden: the switch that shows them again, opposite the title. */
function FardOff() {
  const t = useTranslations('practice.fard');
  return (
    <section aria-labelledby="fard-off-title" className="flex flex-col gap-2">
      <TitleRow
        action={
          <Button
            variant="outline"
            tone="primary"
            size="sm"
            icon={<ListChecks aria-hidden />}
            onClick={() => {
              updateStore((s) => setFardTracking(s, true));
              toast.success(t('shown'));
            }}
          >
            {t('turnOn')}
          </Button>
        }
      >
        <h2 id="fard-off-title" className="text-2xl font-medium">
          {t('title')}
        </h2>
      </TitleRow>
      <p className="text-sm leading-7 text-muted-foreground">{t('offLine')}</p>
    </section>
  );
}
