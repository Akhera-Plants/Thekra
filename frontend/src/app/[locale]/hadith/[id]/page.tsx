import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { getQuote } from '@/lib/api/quotes';
import { rethrowUnlessNotFound } from '@/lib/api/server-guard';
import { isTextId } from '@/lib/nav/text-address';
import type { LocaleCode } from '@/lib/types/enums';
import { StudyFullPage } from '@/features/study-panel/components/StudyFullPage';
import { localeAlternates } from '@/lib/seo';

export const revalidate = 300;

/** Ids render on first visit and are cached; rendered whole before it is sent, a missing id answers 404 (و26). */
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/hadith/[id]'>): Promise<Metadata> {
  const { id, locale } = await params;
  const t = await getTranslations({ locale, namespace: 'studyPanel' });
  if (!isTextId(id)) notFound();
  try {
    const { data } = await getQuote(id, { lang: locale as LocaleCode });
    if (data.type !== 'HADITH') return { title: t('titleSharh') };
    const source = locale === 'en' ? (data.source.name || data.source.nameAr) : (data.source.nameAr || data.source.name);
    return {
      title: source ? `${t('titleSharh')}: ${source}` : t('titleSharh'),
      alternates: localeAlternates(locale, `/hadith/${id}`),
    };
  } catch {
    return { title: t('titleSharh') };
  }
}

export default async function HadithStudyPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { id, locale } = await params;
  setRequestLocale(locale);
  // Texts are addressed by UUID: any other id is «غير موجودة», not the API's 400 shown as «حدث خطأ» (و10).
  if (!isTextId(id)) notFound();
  const tCrumbs = await getTranslations('breadcrumbs');
  const tNav = await getTranslations('nav');
  const t = await getTranslations('studyPanel');

  let quote: Awaited<ReturnType<typeof getQuote>>['data'] | null = null;
  try {
    const result = await getQuote(id, { lang: locale as LocaleCode });
    quote = result.data;
  } catch (error) {
    rethrowUnlessNotFound('hadith page', error);
  }
  if (!quote || quote.type !== 'HADITH') notFound();

  return (
    <div className="page-width inner-page flex flex-col gap-6 py-8">
      <Breadcrumbs
        ariaLabel={tNav('breadcrumbs')}
        items={[
          { label: tCrumbs('home'), href: '/' },
          { label: t('titleSharh') },
        ]}
      />
      <h1 className="font-arabic-display text-2xl font-semibold md:text-3xl">
        {t('titleSharh')}
      </h1>
      <Suspense fallback={<p className="text-sm text-muted-foreground">{t('loading')}</p>}>
        <StudyFullPage quote={quote} />
      </Suspense>
    </div>
  );
}
