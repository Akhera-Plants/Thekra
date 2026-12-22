import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { getBranch, getBranchQuotes, getBranches } from '@/lib/api/branches';
import { rethrowUnlessNotFound, topSlugs } from '@/lib/api/server-guard';
import { ArabicText } from '@/components/shared/ArabicText';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { SectionDivider } from '@/components/shared/SectionDivider';
import { FormattedNumber } from '@/components/shared/FormattedNumber';
import { BranchReader } from '@/features/iman-branches/components/BranchReader';
import { BranchRelatedLinks } from '@/features/topic/components/TopicTemplate';
import type { BranchQuotesMeta } from '@/lib/api/branches';
import { TOPIC_PAGE_SIZE } from '@/lib/reading';
import { localeAlternates } from '@/lib/seo';

export const revalidate = 300;

export async function generateStaticParams() {
  const numbers = await topSlugs('branches', async () => (await getBranches({ limit: 100, lang: 'ar' })).data, (branch) => String(branch.number));
  return numbers.map((number) => ({ number }));
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/branches/[number]'>): Promise<Metadata> {
  const { number, locale } = await params;
  const branchNumber = Number(number);
  if (!Number.isInteger(branchNumber) || branchNumber < 1) return {};
  const t = await getTranslations({ locale, namespace: 'branches' });
  try {
    const { data } = await getBranch(branchNumber, locale);
    const title = locale === 'en' ? (data.title || t('branchFallback', { number: data.number })) : data.titleAr;
    return { title, alternates: localeAlternates(locale, `/branches/${branchNumber}`) };
  } catch {
    return {};
  }
}

export default async function BranchDetailPage({
  params,
}: PageProps<'/[locale]/branches/[number]'>) {
  const { number, locale } = await params;
  const branchNumber = Number(number);
  if (!Number.isInteger(branchNumber) || branchNumber < 1) notFound();

  setRequestLocale(locale);
  const t = await getTranslations('branches');
  const tNav = await getTranslations('nav');
  const tCrumbs = await getTranslations('breadcrumbs');

  let detail: Awaited<ReturnType<typeof getBranch>>['data'];
  try {
    detail = (await getBranch(branchNumber, locale)).data;
  } catch (error) {
    rethrowUnlessNotFound('branch page', error);
  }

  // The texts are the page: fail (retry on error.tsx) rather than cache an empty reader.
  const branchQuotes = await getBranchQuotes(branchNumber, { limit: TOPIC_PAGE_SIZE, lang: locale }).catch(
    (error: unknown) => rethrowUnlessNotFound('branch quotes', error),
  );

  const readerItems = branchQuotes.data.items.map((item) => ({
    id: item.quote.id,
    quote: item.quote,
    note: item.link.note,
    linkId: item.link.id,
  }));
  const countsByKind = (branchQuotes.meta as BranchQuotesMeta | undefined)?.countsByKind;

  const heading = locale === 'en'
    ? (detail.title || t('branchFallback', { number: detail.number }))
    : detail.titleAr;

  const explanations =
    detail.explanations.length > 0 ? (
      <section className="flex flex-col gap-3">
        <h3 className="font-arabic-display text-[1.25rem] font-semibold md:text-[1.375rem]">{t('explanations')}</h3>
        <ul className="flex flex-col gap-4">
          {detail.explanations.map((item) => (
            <li key={item.id}>
              <ArabicText size="base">{item.text}</ArabicText>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <div className="page-width inner-page topic-page">
      <Breadcrumbs
        ariaLabel={tNav('breadcrumbs')}
        items={[
          { label: tCrumbs('home'), href: '/' },
          { label: tCrumbs('branches'), href: '/branches' },
          { label: heading },
        ]}
      />

      <article className="flex min-w-0 flex-1 flex-col gap-10">
        <header className="page-heading">
          <p className="eyebrow">
            <FormattedNumber value={detail.number} />
          </p>
          <h1
            id="page-title"
            tabIndex={-1}
            lang={locale === 'en' ? undefined : 'ar'}
            dir={locale === 'en' ? undefined : 'rtl'}
          >
            {heading}
          </h1>
          {/* Each locale shows its own summary or none: no Arabic prose on /en. */}
          {(locale === 'en' ? detail.summary : detail.summaryAr) ? (
            <p className="page-lead">{locale === 'en' ? detail.summary : detail.summaryAr}</p>
          ) : null}
        </header>

        {/* The topic template (owner, 2026-11-01): the tabs right under the title; «الميزان», the branch's explanation
            («الكل» only) and every text inside them, then the sins and deeds of this branch. No action here. */}
        {readerItems.length === 0 ? (
          <div className="flex flex-col gap-6">
            {explanations}
            <div className="next-step">
              <p>{t('noQuotes')}</p>
              <p>{t('pending')}</p>
              <Link href="/branches" className="outline-button mt-3">
                {tCrumbs('branches')}
              </Link>
            </div>
          </div>
        ) : (
          <BranchReader
            intro={explanations}
            number={branchNumber}
            lang={locale}
            items={readerItems}
            total={detail.quoteCount || readerItems.length}
            countsByKind={countsByKind}
            initialHasNext={(branchQuotes.meta as BranchQuotesMeta | undefined)?.hasNext ?? false}
          />
        )}

        {detail.goodDeeds.length > 0 || detail.sins.length > 0 ? <SectionDivider /> : null}
        <BranchRelatedLinks goodDeeds={detail.goodDeeds} sins={detail.sins} />

        <nav className="reader-end" aria-label={tCrumbs('branches')}>
          {detail.prev ? (
            <Link href={`/branches/${detail.prev.number}`} className="outline-button">
              {locale === 'en' && detail.prev.title ? (
                <span>{detail.prev.title}</span>
              ) : (
                <ArabicText as="span" size="sm">{detail.prev.titleAr}</ArabicText>
              )}
            </Link>
          ) : (
            <Link href="/branches" className="outline-button">
              {tCrumbs('branches')}
            </Link>
          )}
          {detail.next ? (
            <Link href={`/branches/${detail.next.number}`} className="solid-button">
              {locale === 'en' && detail.next.title ? (
                <span>{detail.next.title}</span>
              ) : (
                <ArabicText as="span" size="sm">{detail.next.titleAr}</ArabicText>
              )}
            </Link>
          ) : null}
        </nav>
      </article>
    </div>
  );
}
