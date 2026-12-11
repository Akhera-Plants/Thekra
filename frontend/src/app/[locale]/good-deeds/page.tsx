import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { TopicCatalog, type TopicEntry } from '@/components/shared/editorial/TopicCatalog';
import { AKHIRA_TOPIC } from '@/components/shared/header-menu';
import { reportFailure } from '@/lib/errors';
import { getGoodDeeds } from '@/lib/api/good-deeds';
import { getTopicThemes } from '@/lib/api/topic-themes';
import { getPracticeCatalog } from '@/lib/api/practice';
import type { LocaleCode } from '@/lib/types/enums';
import { localeAlternates } from '@/lib/seo';

// Catalogue data is cached for an hour (api-client); the page itself is rebuilt every 5 minutes,
// so a degraded render (below) is replaced quickly.
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<'/[locale]/good-deeds'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'goodDeeds' });
  return { title: t('pageTitle'), alternates: localeAlternates(locale, '/good-deeds') };
}

export default async function GoodDeedsPage({ params }: PageProps<'/[locale]/good-deeds'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('goodDeeds');
  const tHome = await getTranslations('home');
  const tCrumbs = await getTranslations('breadcrumbs');

  const deeds: Awaited<ReturnType<typeof getGoodDeeds>>['data'] = [];
  try {
    for (let page = 1; page <= 20; page += 1) {
      const batch = (await getGoodDeeds({
        page,
        limit: 100,
        lang: locale as LocaleCode,
      })).data;
      deeds.push(...batch);
      if (batch.length < 100) break;
    }
  } catch (error) {
    // The list is the page: error.tsx with a retry, not a cached empty catalogue.
    reportFailure('good-deeds catalogue', error);
    throw error;
  }

  // Theme labels for the search (a theme hit opens its page with that chip on), without «تذكّر الآخرة». Optional.
  const themes = await getTopicThemes()
    .then((res) => res.data.filter((theme) => theme.pages.goodDeeds !== AKHIRA_TOPIC))
    .catch((error: unknown) => {
      reportFailure('topic themes', error);
      return [];
    });

  // «يمكنك جعلها عادة»: the deeds a catalog habit belongs to. Optional: without the catalog the switch is hidden.
  const habitDeeds = await getPracticeCatalog()
    .then((res) => new Set(res.data.habits.map((habit) => habit.deed)))
    .catch((error: unknown) => {
      reportFailure('practice catalog', error);
      return new Set<string>();
    });

  // «تذكّر الآخرة» is a header link of its own, not one of «الطاعات» (owner round 7).
  const entries: TopicEntry[] = deeds.filter((deed) => deed.slug !== AKHIRA_TOPIC).map((deed) => ({
    href: `/good-deeds/${deed.slug}`,
    nameAr: deed.pair?.titleAr ?? deed.nameAr,
    name: deed.pair?.titleEn ?? deed.name,
    quoteCount: deed.quoteCount,
    domainKey: deed.domainKey ?? null,
    taxonomyOrder: deed.taxonomyOrder ?? null,
    kabira: false,
    contemporary: deed.isContemporary === true,
    hasHabit: habitDeeds.has(deed.slug),
  }));

  return (
    <TopicCatalog
      entries={entries}
      intent="good-deed"
      pageTitle={t('pageTitle')}
      eyebrow={tHome('deedOverline')}
      lead={tHome('deedEntryDescription')}
      pathHref="/good-deeds"
      pathLabel={tCrumbs('goodDeeds')}
      searchPlaceholder={t('searchPlaceholder')}
      searchLabel={t('searchPlaceholder')}
      noResults={t('noResults')}
      contemporaryLabel={t('contemporary')}
      themes={themes}
      flag={{ kind: 'habit', label: t('habitOnly') }}
    />
  );
}
