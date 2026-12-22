import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AuthPage } from '@/features/auth/components/AuthPage';
import { ResetPasswordPanel } from '@/features/auth/components/NewPasswordForm';

export async function generateMetadata({ params }: PageProps<'/[locale]/reset-password'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'account.reset' });
  return { title: t('title'), robots: { index: false } };
}

export default async function ResetPasswordPage({ params }: PageProps<'/[locale]/reset-password'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('account.reset');
  return (
    <AuthPage title={t('title')} lead={t('lead')}>
      <ResetPasswordPanel />
    </AuthPage>
  );
}
