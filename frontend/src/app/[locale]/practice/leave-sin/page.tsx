import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { MembersOnly } from '@/features/auth/components/MembersOnly';
import { LeaveSinView } from '@/features/practice/components/LeaveSinView';

/**
 * «تخفَّف»: local only. A generic tab title (never a sin name), no index, no canonical in the sitemap;
 * the sin is never in the URL (a sin page hands it over through device storage). Members only: the program lives in the
 * account's encrypted vault, so a guest signs in first and comes back here (the practice pages around it are local-first).
 */
export async function generateMetadata({ params }: PageProps<'/[locale]/practice/leave-sin'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'leaveSin' });
  return { title: { absolute: t('genericTitle') }, robots: { index: false, follow: false } };
}

export default async function LeaveSinPage({ params }: PageProps<'/[locale]/practice/leave-sin'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('leaveSin');
  const tNav = await getTranslations('nav');
  const tCrumbs = await getTranslations('breadcrumbs');
  return (
    <div className="page-width inner-page">
      <Breadcrumbs
        ariaLabel={tNav('breadcrumbs')}
        items={[{ label: tCrumbs('home'), href: '/' }, { label: tNav('menuItems.habits'), href: '/practice' }, { label: t('title') }]}
      />
      <header className="page-heading">
        <h1 id="page-title" tabIndex={-1}>
          {t('title')}
        </h1>
        <p className="page-lead">{t('lead')}</p>
      </header>
      <MembersOnly>
        <LeaveSinView />
      </MembersOnly>
    </div>
  );
}
