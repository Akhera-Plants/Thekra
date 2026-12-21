import { useTranslations } from 'next-intl';
import { ExternalLink } from 'lucide-react';
import { HELPLINE_DIRECTORY_URL } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';

/**
 * The quiet pointer to help on a help-only sin (practice-core `isHelpOnlySin`, owner 2026-12-22): shown on the sin page
 * in place of «تخفَّف», and in place of the stages of a program started before. Two interface lines and a link to a
 * directory of helplines by country; no phone number, verse, hadith or ruling.
 */
export function SinHelpNote() {
  const t = useTranslations('leaveSin.atRisk');
  return (
    <aside aria-label={t('label')} className="flex max-w-reading flex-col gap-3 rounded-xl border border-border bg-card p-5">
      <p className="text-lg leading-8 font-medium">{t('alone')}</p>
      <p className="text-base leading-8 text-muted-foreground">{t('talk')}</p>
      <Button asChild variant="outline" tone="primary" size="md" className="self-start">
        <a href={HELPLINE_DIRECTORY_URL} target="_blank" rel="noopener noreferrer">
          {t('link')}
          <ExternalLink aria-hidden />
          <span className="sr-only">{t('newTab')}</span>
        </a>
      </Button>
    </aside>
  );
}
