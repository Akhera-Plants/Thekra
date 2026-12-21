'use client';

import { ListChecks } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { fardEnabled, setFardTracking } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { TitleRow } from '@/components/shared/kit/title-row';
import { SectionDivider } from '@/components/shared/SectionDivider';
import { updateStore } from '@/lib/practice/local-store';
import { useWirdContext, type WirdContext } from '../../hooks/useWirdContext';
import { PracticeLoading } from '../PracticeLoading';
import { FardSection } from '../wird/FardSection';
import { QadaSection } from '../wird/QadaSection';
import { FastingQadaSection } from './FastingQadaSection';

/**
 * «عاداتي › فرائضي» (owner 2026-12-11, the app's trial «فرائضي»). Owner round 8 (R6, R8): three sections of one shape
 * (title, its one action opposite it, a short line), ordered by weight and use: the five prayers of each day across the
 * page, then what is made up side by side on a wide screen (no empty cell): «قضاء الصلوات» and «قضاء الصيام», all synced with
 * the account (a guest reads at the top that it is kept in this browser: GuestSignInReminder). No prayer times here
 * (they stay in the settings). «فرائض دورية» («صلاة الجمعة») left this page (owner, after round 8): an added one stays
 * in «الأعمال الدورية».
 */
export function PrayersView() {
  const context = useWirdContext();
  if (!context) return <PracticeLoading />;
  return <PrayersBody context={context} />;
}

function PrayersBody({ context }: { context: WirdContext }) {
  const { snapshot, today } = context;
  const { store } = snapshot;
  return (
    <div className="section-columns">
      <div className="section-columns-full">{fardEnabled(store) ? <FardSection store={store} today={today} showQada={false} /> : <FardOff />}</div>
      <SectionDivider />
      <QadaSection store={store} today={today} headingLevel={2} />
      <SectionDivider />
      <FastingQadaSection store={store} today={today} />
    </div>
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
