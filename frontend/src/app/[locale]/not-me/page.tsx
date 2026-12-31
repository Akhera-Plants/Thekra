import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AuthPage } from '@/features/auth/components/AuthPage';
import { NotMePanel } from '@/features/auth/components/LinkActionPanels';

export async function generateMetadata({ params }: PageProps<'/[locale]/not-me'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'account.notMe' });
  return { title: t('title'), robots: { index: false } };
}

export default async function NotMePage({ params }: PageProps<'/[locale]/not-me'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('account.notMe');
  return (
    <AuthPage title={t('title')}>
      <NotMePanel />
    </AuthPage>
  );
}
