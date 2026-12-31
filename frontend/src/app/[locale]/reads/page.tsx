import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { MembersOnly } from '@/features/auth/components/MembersOnly';
import { PracticeLoading } from '@/features/practice/components/PracticeLoading';
import { ReadsList } from '@/features/quran-hadith-browser/components/ReadsList';

/**
 * «المقروء» (owner 2026-12-11): every text marked read, beside «المحفوظات» in «المزيد». A static shell: the marks are read
 * from this browser's practice store and the texts are fetched in the browser. Personal, so not indexed and not in the
 * sitemap (robots keeps `/reads` out). Local-first like the practice pages: marks linked to an account wait for its sign-in.
 */
export async function generateMetadata({ params }: PageProps<'/[locale]/reads'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'reads.page' });
  return { title: t('title'), robots: { index: false, follow: false } };
}

export default async function ReadsPage({ params }: PageProps<'/[locale]/reads'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('reads.page');
  const tNav = await getTranslations('nav');
  const tCrumbs = await getTranslations('breadcrumbs');
  return (
    <div className="page-width inner-page">
      <Breadcrumbs ariaLabel={tNav('breadcrumbs')} items={[{ label: tCrumbs('home'), href: '/' }, { label: t('title') }]} />
      <header className="page-heading">
        <h1 id="page-title" tabIndex={-1}>
          {t('title')}
        </h1>
        <p className="page-lead">{t('lead')}</p>
      </header>
      <MembersOnly localFirst>
        <Suspense fallback={<PracticeLoading />}>
          <ReadsList />
        </Suspense>
      </MembersOnly>
    </div>
  );
}
