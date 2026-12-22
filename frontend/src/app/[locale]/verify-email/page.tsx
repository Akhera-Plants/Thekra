import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AuthPage } from '@/features/auth/components/AuthPage';
import { VerifyEmailPanel } from '@/features/auth/components/LinkActionPanels';

export async function generateMetadata({ params }: PageProps<'/[locale]/verify-email'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'account.verify' });
  return { title: t('title'), robots: { index: false } };
}

export default async function VerifyEmailPage({ params }: PageProps<'/[locale]/verify-email'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('account.verify');
  return (
    <AuthPage title={t('title')}>
      <VerifyEmailPanel />
    </AuthPage>
  );
}
