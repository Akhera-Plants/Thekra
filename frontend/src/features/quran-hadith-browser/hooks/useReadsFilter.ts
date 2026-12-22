import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { readDoorGroups, readIdsUnder, type ReadDoor } from '@thekra/practice-core';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useReadTopics } from './useReadTopics';

/**
 * The filter of «المقروء»: `?door=` and `?topic=`, read from the URL and written back on each tap, as the catalogues do
 * with `?domain=`. A door or a topic that holds none of the listed texts (an old link) filters nothing.
 * `ids`: every listed text; `read`: those marked read now, the only ones counted.
 */
export function useReadsFilter(ids: readonly string[], read: ReadonlySet<string>) {
  const { data, isLoading: isLoadingDoors, isError, error, refetch } = useReadTopics(ids);
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const groups = useMemo(() => (data ? readDoorGroups(data.topics, read) : []), [data, read]);
  const group = groups.find((item) => item.door === searchParams.get('door')) ?? null;
  const topic = group?.topics.find((item) => item.slug === searchParams.get('topic'))?.slug ?? null;
  const door = group?.door ?? null;

  /** The texts that still open; every listed text while the answer is not known. */
  const openIds = useMemo(() => {
    const unpublished = new Set(data?.unpublished);
    return ids.filter((id) => !unpublished.has(id));
  }, [data, ids]);
  const shownIds = useMemo(() => (data && door ? readIdsUnder(openIds, data.topics, door, topic) : openIds), [data, door, openIds, topic]);

  const setFilter = useCallback(
    (nextDoor: ReadDoor | null, nextTopic: string | null = null) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [name, value] of [['door', nextDoor], ['topic', nextTopic]] as const) {
        if (value) params.set(name, value);
        else params.delete(name);
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // A link that names a door waits for its texts; without one the list shows at once and the doors join it.
  const isLoadingList = isLoadingDoors && searchParams.has('door');
  return { groups, group, topic, openIds, shownIds, setFilter, isLoadingDoors, isLoadingList, isError, error, refetch };
}
