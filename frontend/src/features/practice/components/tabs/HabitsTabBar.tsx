'use client';

import { useLayoutEffect, useRef } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/shared/kit/button';
import { useEdgeFade } from '@/hooks/use-edge-fade';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { HABITS_TABS, habitsTabOf, REVIEW_HREF } from './habits-tabs';

/**
 * The tab bar of «عاداتي» (owner 2026-12-11, reference underline tabs; an icon before each label, round 8): «الكل · عاداتي · فرائضي · توباتي · الأعمال
 * الدورية · السجل». Each tab is a link to its own route (so it is a `<nav>` with `aria-current`, not an ARIA tablist). On a narrow
 * phone the row scrolls sideways instead of cutting a label, and opens with the current tab in the middle of it (in either
 * direction); the hairline under the row is the reference's.
 */
export function HabitsTabBar() {
  const t = useTranslations('practice.tabs');
  const current = habitsTabOf(usePathname());
  const rowRef = useRef<HTMLUListElement>(null);
  useEdgeFade(rowRef);
  useLayoutEffect(() => {
    const row = rowRef.current;
    const tab = row?.querySelector('[aria-current="page"]');
    if (!row || !tab) return;
    const rowBox = row.getBoundingClientRect();
    const tabBox = tab.getBoundingClientRect();
    // A distance on screen, so it holds for the negative `scrollLeft` of a right-to-left row; only this row moves.
    row.scrollLeft += tabBox.left + tabBox.width / 2 - (rowBox.left + rowBox.width / 2);
  }, [current]);
  return (
    <nav aria-label={t('label')} className="w-full border-b border-border" data-tour="tabs">
      <ul
        ref={rowRef}
        className={cn(
          'edge-fade -mb-px flex w-full gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] sm:gap-4 [&::-webkit-scrollbar]:hidden',
        )}
      >
        {HABITS_TABS.map((tab) => {
          const active = current === tab.key;
          return (
            <li key={tab.key} className="flex shrink-0">
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-11 items-center gap-1.5 px-2 pb-2.5 pt-2 text-base whitespace-nowrap transition-colors duration-150 sm:px-1',
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:content-['']",
                  active ? 'font-semibold text-primary-text after:bg-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <tab.icon aria-hidden className="size-4 shrink-0" />
                {t(tab.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * «محاسبة النفس» beside «رسائلي» in the header of «عاداتي», on every tab (beta notes 2026-12: testers did not find it under
 * «السجل»). A link to `/practice/review`; on that page it is the current one.
 */
export function ReviewEntryLink() {
  const t = useTranslations('practice.tabs');
  const current = usePathname() === REVIEW_HREF;
  return (
    <Button asChild variant="outline" tone="primary" className={cn('rounded-full text-base', current && 'border-primary')}>
      <Link href={REVIEW_HREF} aria-current={current ? 'page' : undefined}>
        <ClipboardCheck aria-hidden />
        {t('review')}
      </Link>
    </Button>
  );
}
