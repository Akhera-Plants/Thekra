'use client';

import { useTranslations } from 'next-intl';
import { GENDERS, updateSettings, type Gender } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { updatePrefs, updateStore } from '@/lib/practice/local-store';

/**
 * «ذكر · أنثى · لاحقًا» on «فرائضي» (owner, round 10): asked once, while the member has not said. «لاحقًا» does not ask
 * again; the settings keep the row.
 */
export function GenderAsk() {
  const t = useTranslations('settings.gender');
  const save = (gender: Gender) => updateStore((s) => updateSettings(s, { gender }));
  return (
    <section aria-labelledby="gender-ask" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-1">
        <h2 id="gender-ask" className="text-lg font-medium">
          {t('label')}
        </h2>
        <p className="text-sm leading-7 text-muted-foreground">{t('note')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {GENDERS.map((gender) => (
          <Button key={gender} variant="outline" tone="primary" className="min-w-24" onClick={() => save(gender)}>
            {t(gender)}
          </Button>
        ))}
        <Button variant="outline" tone="neutral" className="min-w-24" onClick={() => updatePrefs((p) => ({ ...p, genderAskedLater: true }))}>
          {t('later')}
        </Button>
      </div>
    </section>
  );
}
