import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { TOUR_WEB_REPLAY_HREF } from '@thekra/practice-core';

export async function SiteFooter() {
  const tApp = await getTranslations('app');
  const tNav = await getTranslations('nav');
  const tFooter = await getTranslations('footer');

  return (
    <footer className="site-footer">
      <div className="footer-main page-width">
        <div className="footer-brand">
          <Link href="/" className="footer-logo">
            {tApp('name')} <span>{tApp('tagline')}</span>
          </Link>
          <p>
            {/* The space keeps the words apart on phones, where the line break is hidden (site-public.css). */}
            {tFooter('blurbLine1')}{' '}
            <br />
            {tFooter('blurbLine2')}
          </p>
        </div>
        <nav className="footer-links" aria-labelledby="footer-paths">
          <h2 id="footer-paths">{tFooter('pathsHeading')}</h2>
          <Link href="/sins">{tNav('sins')}</Link>
          <Link href="/good-deeds">{tNav('goodDeeds')}</Link>
          <Link href="/branches">{tNav('branches')}</Link>
          <Link href="/practice">{tNav('menuItems.habits')}</Link>
        </nav>
        <nav className="footer-links" aria-labelledby="footer-about">
          <h2 id="footer-about">{tFooter('aboutHeading')}</h2>
          <Link href="/about">{tNav('about')}</Link>
          <Link href="/about#content-methodology">{tFooter('methodology')}</Link>
          <Link href="/favorites">{tNav('favorites')}</Link>
          <Link href={TOUR_WEB_REPLAY_HREF}>{tFooter('tour')}</Link>
        </nav>
      </div>
      <div className="footer-bottom page-width">
        <span>{tFooter('copyright')}</span>
      </div>
    </footer>
  );
}
