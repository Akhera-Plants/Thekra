import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { ChevronDown } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { DoorArt, type DoorArtKind } from '@/components/home/DoorArt';
import { reportFailure } from '@/lib/errors';
import { getCatalogSources } from '@/lib/api/sources';
import { getAyah } from '@/lib/api/quran';
import { formatDigits } from '@/lib/format/digits';
import type { LocaleCode } from '@/lib/types/enums';
import { localeAlternates } from '@/lib/seo';

export const revalidate = 3600;

/** The home's three doors, in the owner's order, with the home's own copy keys (`home.<key>…`). */
const DOORS: ReadonlyArray<{ key: 'deed' | 'sin' | 'branch'; href: string; art: DoorArtKind; tone: string }> = [
  { key: 'deed', href: '/good-deeds', art: 'leaf', tone: 'pathway-primary' },
  { key: 'sin', href: '/sins', art: 'arch', tone: 'pathway-soft' },
  { key: 'branch', href: '/branches', art: 'book', tone: 'pathway-faith' },
];
const CONDITIONS = ['remembrance', 'heart', 'listening', 'presence'] as const;
const SOURCE_RULES = ['verse', 'hadith', 'book', 'quoted'] as const;
const PRIVACY_POINTS = ['device', 'encrypted', 'notifications', 'kinship'] as const;
const SECTION_HEADING = 'font-arabic-display text-[1.5rem] font-semibold leading-snug md:text-[1.75rem]';

export async function generateMetadata({ params }: PageProps<'/[locale]/about'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'about' });
  return { title: t('pageTitle'), alternates: localeAlternates(locale, '/about') };
}

/**
 * «عن ذكرى» (owner round 7): what the site does, in the order a newcomer meets it — the three doors (the home's own
 * cards), «عاداتي» with «لحظة مجاهدة», privacy, then the name's verse and «منهجية المحتوى» (the footer's anchor,
 * `#content-methodology`) with the open texts and their books. Every claim comes from the site's own copy.
 */
export default async function AboutPage({ params }: PageProps<'/[locale]/about'>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('about');
  const tNav = await getTranslations('nav');
  const tCrumbs = await getTranslations('breadcrumbs');
  const tHome = await getTranslations('home');
  const tMoment = await getTranslations('leaveSin.moment');
  const lang = locale as LocaleCode;
  const [sources, verse] = await Promise.all([
    getCatalogSources({ limit: 100, lang })
      .then((result) => result.data)
      .catch((error: unknown) => {
        // Optional list of source books: the page reads fine without it.
        reportFailure('about sources', error);
        return [];
      }),
    // Qaf 50:37 as stored (content rule §3.1); the philosophy reads fine without it.
    getAyah(50, 37, { lang })
      .then((result) => result.data)
      .catch((error: unknown) => {
        reportFailure('about verse', error);
        return null;
      }),
  ]);
  const surah = verse?.quran ? (locale === 'ar' ? verse.quran.surahNameAr : verse.quran.surahName) : null;
  const verseEnglish = locale === 'en' ? (verse?.translation?.text?.trim() ?? null) : null;
  const books = sources.filter((source) => (locale === 'ar' ? source.nameAr : source.name));

  return (
    <div className="page-width inner-page about-page">
      <Breadcrumbs
        ariaLabel={tNav('breadcrumbs')}
        items={[
          { label: tCrumbs('home'), href: '/' },
          { label: tCrumbs('about') },
        ]}
      />

      <header className="page-heading">
        <h1 id="page-title" tabIndex={-1}>{t('pageTitle')}</h1>
        <p className="page-lead">{t('lead')}</p>
      </header>

      <section aria-labelledby="about-doors" className="about-section">
        <h2 id="about-doors" className={SECTION_HEADING}>{tHome('entryTitle')}</h2>
        <p className="about-text about-measure">{t('doorsLead')}</p>
        <div className="pathways about-doors">
          {DOORS.map((door) => (
            <Link key={door.key} className={`pathway ${door.tone}`} href={door.href}>
              <DoorArt kind={door.art} className="door-art" />
              <span className="pathway-top">
                <span className="pathway-overline">{tHome(`${door.key}Overline`)}</span>
              </span>
              <span className="pathway-title">{tHome(`${door.key}EntryLabel`)}</span>
              <span className="pathway-description">{tHome(`${door.key}EntryDescription`)}</span>
              <span className="pathway-cta">
                {tHome(`${door.key}Cta`)}{' '}
                <span className="pathway-arrow">
                  <DirectionalArrow className="size-[19px]" />
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="about-habits" className="about-section">
        <h2 id="about-habits" className={SECTION_HEADING}>{tNav('habits')}</h2>
        <p className="about-text about-measure">{t('habitsLead')}</p>
        <Link className="outline-button self-start" href="/practice">
          {t('habitsCta')} <DirectionalArrow className="size-[18px]" />
        </Link>
        <div className="about-panel">
          <h3 className="text-xl font-medium">{tMoment('title')}</h3>
          <p className="about-text">{t('momentBody')}</p>
        </div>
      </section>

      {/* `#privacy` is the mobile app's privacy link (mobile/src/lib/site.ts). */}
      <section id="privacy" aria-labelledby="about-privacy" className="about-section">
        <h2 id="about-privacy" className={SECTION_HEADING}>{t('privacyTitle')}</h2>
        <p className="about-text about-measure">{t('privacyLead')}</p>
        <ul className="about-facts">
          {PRIVACY_POINTS.map((point) => (
            <li key={point} className="about-fact">
              <p className="about-fact__line">{t(`privacy.${point}`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="philosophy" aria-labelledby="philosophy-title" className="about-section">
        <h2 id="philosophy-title" className={SECTION_HEADING}>{t('philosophyTitle')}</h2>
        {verse ? (
          <figure className="about-verse">
            <blockquote lang="ar" dir="rtl" className="font-quran text-[1.625rem] leading-[2] md:text-[2.125rem]">
              ﴿{verse.textAr}﴾
            </blockquote>
            {verseEnglish ? <p className="text-lg leading-8">{verseEnglish}</p> : null}
            {surah && verse.quran?.ayahNumber != null ? (
              <figcaption className="text-sm text-muted-foreground">
                {tHome('verseCitation', {
                  surah,
                  chapter: formatDigits(verse.quran.surahNumber ?? 50),
                  ayah: formatDigits(verse.quran.ayahNumber),
                })}
              </figcaption>
            ) : null}
          </figure>
        ) : null}
        <p className="about-text about-measure">{t('philosophyLead')}</p>
        <ol className="about-facts">
          {CONDITIONS.map((key) => (
            <li key={key} className="about-fact">
              <strong className="about-fact__title">{t(`conditions.${key}.title`)}</strong>
              <p className="about-fact__line">{t(`conditions.${key}.line`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="content-methodology" aria-labelledby="methodology-title" className="about-section">
        <h2 id="methodology-title" className={SECTION_HEADING}>{t('methodologyTitle')}</h2>
        <p className="about-text about-measure">{t('methodologyLead')}</p>
        <dl className="about-facts">
          {SOURCE_RULES.map((rule) => (
            <div key={rule} className="about-fact">
              <dt className="about-fact__title">{t(`methodology.${rule}.title`)}</dt>
              <dd className="about-fact__line">{t(`methodology.${rule}.line`)}</dd>
            </div>
          ))}
        </dl>

        <div className="about-subsection about-measure">
          <h3 className="text-xl font-medium">{t('openitiTitle')}</h3>
          <p className="about-text">{t('openitiBody')}</p>
          {books.length > 0 ? (
            <details className="group">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-medium text-primary-text [&::-webkit-details-marker]:hidden">
                <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                {t('booksToggle', { n: formatDigits(books.length) })}
              </summary>
              <ul className="flex flex-col divide-y divide-border pt-2">
                {books.map((book) => {
                  const title = locale === 'ar' ? book.nameAr : book.name;
                  const author = locale === 'ar' ? book.authorAr : book.author;
                  return (
                    <li key={book.id} className="flex flex-col gap-0.5 py-3">
                      <p>
                        <strong className="font-medium">{title}</strong>
                        {author ? <span className="text-muted-foreground"> — {author}</span> : null}
                      </p>
                      {/* Visitors see what they can read, with its unit; the imported/published counts are internal (W-20). */}
                      {(book.publishedQuoteCount ?? 0) > 0 ? (
                        <p className="text-sm text-muted-foreground">
                          {t('publishedTexts', { count: book.publishedQuoteCount ?? 0, n: formatDigits(book.publishedQuoteCount ?? 0) })}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </details>
          ) : null}
        </div>
      </section>
    </div>
  );
}
