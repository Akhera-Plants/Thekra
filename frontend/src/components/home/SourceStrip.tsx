'use client';

import { useState, type CSSProperties } from 'react';
import { Pause, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface SourceStripProps {
  locale: 'ar' | 'en';
  /** Source names in the active locale, already ranked and de-duplicated on the server. */
  names: readonly string[];
}

/** One lap must be wider than a wide screen, so a short list repeats before it loops. */
const MIN_NAMES_PER_LAP = 8;
const SECONDS_PER_NAME = 4.5;

function StarMark() {
  return (
    <svg className="src-star" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2l2.6 4.2 4.8-1.1-1.1 4.8L22 12l-4.2 2.6 1.1 4.8-4.8-1.1L12 22l-2.6-4.2-4.8 1.1 1.1-4.8L2 12l4.2-2.6-1.1-4.8 4.8 1.1z" />
    </svg>
  );
}

function Lap({ entries }: { entries: readonly { key: string; name: string }[] }) {
  return (
    <span className="src-lap">
      {entries.map(({ key, name }) => (
        <span className="src-item" key={key}>
          <span className="source-mark-title">{name}</span>
          <StarMark />
        </span>
      ))}
    </span>
  );
}

/**
 * «تذكير تعرف مصدره» at the foot of the home: the source names drift by like a manuscript band. Two identical lanes
 * move in step; the upper one is green and visible only through a window in the middle, so each name lights up as it
 * passes the centre and dims as it leaves. Reduced motion shows the plain list; a button stops the drift (WCAG 2.2.2).
 */
export function SourceStrip({ locale, names }: SourceStripProps) {
  const t = useTranslations('home');
  const [isPaused, setIsPaused] = useState(false);

  const repeats = Math.max(1, Math.ceil(MIN_NAMES_PER_LAP / names.length));
  const entries = Array.from({ length: repeats }, (_, round) =>
    names.map((name) => ({ key: `${round}-${name}`, name })),
  ).flat();
  const loopStyle = { '--src-duration': `${entries.length * SECONDS_PER_NAME}s` } as CSSProperties;
  const handleToggle = () => setIsPaused((paused) => !paused);

  return (
    <section className="sources-section mt-6 md:mt-8" aria-labelledby="sources-title">
      <div className="sources-top src-top">
        <div className="sources-heading">
          <h2 id="sources-title">{t('sourcesHeading')}</h2>
          <p>{t('sourcesLead')}</p>
        </div>
        <button type="button" className="src-toggle" aria-pressed={isPaused} onClick={handleToggle}>
          {isPaused ? <Play aria-hidden /> : <Pause aria-hidden />}
          <span>{isPaused ? t('sourcesPlay') : t('sourcesPause')}</span>
        </button>
      </div>

      <ul className="source-group src-static" aria-label={t('sourcesAria')}>
        {names.map((name) => (
          <li className="source-mark" key={name}>
            <span className="source-mark-title">{name}</span>
          </li>
        ))}
      </ul>

      {/* The drift is decoration over the list above, which screen readers and reduced motion get instead. The lanes
          are LTR so the loop's geometry is simple; Arabic names inside still read right-to-left. */}
      <div className="src-loop" data-paused={isPaused} data-dir={locale === 'ar' ? 'rtl' : 'ltr'} style={loopStyle} aria-hidden dir="ltr">
        <div className="src-lane">
          <div className="src-track">
            <Lap entries={entries} />
            <Lap entries={entries} />
          </div>
        </div>
        <div className="src-lane src-lit">
          <div className="src-track">
            <Lap entries={entries} />
            <Lap entries={entries} />
          </div>
        </div>
      </div>
    </section>
  );
}
