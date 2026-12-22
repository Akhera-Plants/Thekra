'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ReadDoor, ReadDoorGroup } from '@thekra/practice-core';
import { FilterChip, FILTER_CHIP_ROW } from '@/components/shared/editorial/FilterChip';
import { ThemeChips } from '@/components/shared/editorial/ThemeChips';

/** The doors' own names in the site's menus. */
const DOOR_LABEL = {
  'good-deeds': 'goodDeeds',
  sins: 'sins',
  akhira: 'menuItems.akhira',
  branches: 'branches',
} as const satisfies Record<ReadDoor, string>;

interface ReadsFilterProps {
  groups: readonly ReadDoorGroup[];
  /** Every text of the list still marked read. */
  total: number;
  /** The chosen door; null is «الكل». */
  group: ReadDoorGroup | null;
  /** The chosen topic of the door; null is all of them. */
  topic: string | null;
  onChange: (door: ReadDoor | null, topic?: string | null) => void;
}

/**
 * «المقروء» by door, then by one topic of the door (owner, 2026-12-22): the catalogues' chips, and under them the topic
 * pages' own second row. A door whose texts were all marked unread leaves the row unless it is the chosen one.
 */
export function ReadsFilter({ groups, total, group, topic, onChange }: ReadsFilterProps) {
  const t = useTranslations('reads');
  const tNav = useTranslations('nav');
  const lang = useLocale() === 'en' ? 'en' : 'ar';
  const doors = groups.filter((item) => item.count > 0 || item === group);
  if (doors.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div role="group" aria-label={t('page.doorsLabel')} className={FILTER_CHIP_ROW}>
        <FilterChip pressed={!group} count={total} onClick={() => onChange(null)}>
          {t('all')}
        </FilterChip>
        {doors.map((item) => (
          <FilterChip key={item.door} pressed={item === group} count={item.count} onClick={() => onChange(item === group ? null : item.door)}>
            {tNav(DOOR_LABEL[item.door])}
          </FilterChip>
        ))}
      </div>
      {group && group.topics.length > 1 ? (
        <ThemeChips
          // A new door starts its row from the beginning.
          key={group.door}
          themes={group.topics.map((item) => ({ key: item.slug, label: lang === 'ar' ? item.nameAr : item.name || item.nameAr, count: item.count }))}
          value={topic}
          onValueChange={(next) => onChange(group.door, next)}
          allLabel={t('all')}
          label={t('page.topicsLabel', { door: tNav(DOOR_LABEL[group.door]) })}
          lang={lang}
          // Dozens of topics (a long reading history) scroll inside three rows and a half instead of pushing the texts away.
          className="md:max-h-44 md:flex-wrap md:overflow-y-auto md:[scrollbar-width:thin]"
        />
      ) : null}
    </div>
  );
}
