import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { FeaturedReminder } from '@/components/home/FeaturedReminder';
import { Moments } from '@/components/home/Moments';
import { OrnamentalDivider } from '@/components/home/OrnamentalDivider';
import { Pathways } from '@/components/home/Pathways';
import { SourceStrip } from '@/components/home/SourceStrip';
import { SiteTour } from '@/features/tour/components/SiteTour';
import { getHomeMoments } from '@/lib/api/home-moments';
import { getReminderOfTheDay } from '@/lib/api/quotes';
import { getSourceStripNames } from '@/lib/api/source-strip';
import { reportFailure } from '@/lib/errors';
import { localeAlternates } from '@/lib/seo';

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'app' });
  // absolute: the home title is the brand line, not a topic, so no template suffix.
  return {
    title: { absolute: `${t('name')} — ${t('tagline')}` },
    alternates: localeAlternates(locale, '/'),
  };
}

// Public and the same for everyone: cached, rebuilt at most every 5 minutes, so the API's reminder of the day rolls
// over within one revalidation window.
export const revalidate = 300;

/**
 * The home (owner, 2026-12): one fixed page for visitors and members alike — the doors («أعنّي على فعل طاعة» ·
 * «تخفَّف من ذنب» · «شُعَب الإيمان», each opening its list page), the reminder of the day under them,
 * «في لحظاتٍ مثل هذه», and the drifting source names at the foot. A first visit is offered «جولة في ذكرى».
 * No habit sections: the member's habits live in «عاداتي».
 */
export default async function HomePage({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const lang = locale === 'en' ? 'en' : 'ar';
  const tApp = await getTranslations('app');

  const [reminderResult, moments, sourceNames] = await Promise.all([
    getReminderOfTheDay(lang).then(
      (result) => ({ ok: true as const, reminder: result.data }),
      (error: unknown) => {
        reportFailure('home reminder', error);
        return { ok: false as const, reminder: null };
      },
    ),
    getHomeMoments(lang),
    getSourceStripNames(lang),
  ]);
  // With the reminder and the moments both down the API is unreachable: show the retry (error.tsx) instead of
  // caching a page of doors only for everyone.
  if (!reminderResult.ok && moments.length === 0) {
    throw new Error('Home page: every data source failed');
  }
  const { reminder } = reminderResult;

  return (
    <div className="page-width flex flex-1 flex-col pb-10">
      <h1 className="sr-only">{tApp('name')}</h1>
      <Pathways />
      {reminder ? (
        <>
          <OrnamentalDivider />
          <div className="home-reminder">
            <FeaturedReminder quote={reminder} />
          </div>
        </>
      ) : null}
      {moments.length > 0 ? (
        <>
          <OrnamentalDivider />
          <div className="pt-2">
            <Moments moments={moments} />
          </div>
        </>
      ) : null}
      <SourceStrip locale={lang} names={sourceNames} />
      {/* «جولة في ذكرى»: the first-visit invitation and the `?tour=1` replay (client only, so the page stays static). */}
      <Suspense fallback={null}>
        <SiteTour />
      </Suspense>
    </div>
  );
}
