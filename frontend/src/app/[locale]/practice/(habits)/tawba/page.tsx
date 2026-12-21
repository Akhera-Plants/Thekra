import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { TawbaView } from '@/features/practice/components/tawba/TawbaView';
import { localeAlternates } from '@/lib/seo';

// «عاداتي › توباتي» (owner 2026-12-11). A static shell: the «تخفَّف» programs are read from this device, covered.
export async function generateMetadata({ params }: PageProps<'/[locale]/practice/tawba'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'nav.menuItems' });
  const tTabs = await getTranslations({ locale, namespace: 'practice.tabs' });
  return { title: `${tTabs('tawba')} · ${t('habits')}`, alternates: localeAlternates(locale, '/practice/tawba') };
}

export default async function TawbaPage({ params }: PageProps<'/[locale]/practice/tawba'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <TawbaView />;
}
