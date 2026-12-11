/**
 * The shown name of a sin, from the public sins list (the same request for every user; `useSins({ limit: 100 })`), or
 * for a sin the member named («ذنب غير موجود في القائمة», `own:<id>`) the name kept in its program. Never the raw slug:
 * an unknown sin reads as «برنامجك». Used only where the screen may name the user's own program (inside «تخفَّف», «لحظة
 * مجاهدة», and uncovered or unlocked rows); never in a title, a header or a notification.
 */

import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { isOwnSin, ownSinName } from '@thekra/practice-core';
import { useSins } from '@/lib/api/sins';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';

export const SINS_QUERY = { limit: 100 } as const;

export function useSinName(): { name: (slug: string) => string; isLoading: boolean; list: { slug: string; name: string }[] } {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const sins = useSins(SINS_QUERY);
  const programs = usePracticeStore((st) => st.store.programs);
  const name = useCallback(
    (slug: string) => {
      if (isOwnSin(slug)) return ownSinName(programs, slug) ?? t('sinProgram.unnamed');
      const s = sins.data?.find((x) => x.slug === slug);
      if (!s) return t('sinProgram.unnamed');
      return locale === 'en' ? s.name || s.nameAr : s.nameAr || s.name;
    },
    [sins.data, programs, locale, t],
  );
  const list = (sins.data ?? []).map((x) => ({ slug: x.slug, name: name(x.slug) }));
  return { name, isLoading: sins.isLoading, list };
}
