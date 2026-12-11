import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PracticeLoading } from '@/features/practice/components/PracticeLoading';
import { PeriodicView } from '@/features/practice/components/hub/PeriodicView';
import { localeAlternates } from '@/lib/seo';

// «عاداتي › الأعمال الدورية» (round 6 §6). A static shell: the acts are read from the device store. PeriodicView reads
// `?suggestion=` (a good-deed page opens the form on it), so it renders under Suspense.
export async function generateMetadata({ params }: PageProps<'/[locale]/practice/periodic'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'nav.menuItems' });
  return { title: `${t('periodic')} · ${t('habits')}`, alternates: localeAlternates(locale, '/practice/periodic') };
}

export default async function PeriodicPage({ params }: PageProps<'/[locale]/practice/periodic'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <Suspense fallback={<PracticeLoading />}>
      <PeriodicView />
    </Suspense>
  );
}
