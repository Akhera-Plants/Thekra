import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PrayersView } from '@/features/practice/components/prayers/PrayersView';
import { localeAlternates } from '@/lib/seo';

// «عاداتي › فرائضي» (owner 2026-12-11). A static shell: the prayers and the qada are read from the device store.
export async function generateMetadata({ params }: PageProps<'/[locale]/practice/prayers'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'nav.menuItems' });
  const tTabs = await getTranslations({ locale, namespace: 'practice.tabs' });
  return { title: `${tTabs('prayers')} · ${t('habits')}`, alternates: localeAlternates(locale, '/practice/prayers') };
}

export default async function PrayersPage({ params }: PageProps<'/[locale]/practice/prayers'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PrayersView />;
}
