'use client';

import { useEffect, useMemo } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { getAdminBetaNotes, getBetaNoteScreenshot, setBetaNoteStatus } from '@/lib/api/admin-beta-notes';
import type { TBetaNoteStatus } from '@/lib/beta-notes/types';
import { queryKeys } from '@/lib/query-keys';

/** Every tester's notes, newest first, 50 a page («أرني المزيد» asks for the next page). */
export function useAdminBetaNotes(status: TBetaNoteStatus | undefined) {
  return useInfiniteQuery({
    queryKey: queryKeys.betaNotes.admin({ status }),
    queryFn: ({ pageParam }) => getAdminBetaNotes({ status, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta?.hasNext ? last.meta.page + 1 : undefined),
  });
}

export function useSetBetaNoteStatus() {
  const queryClient = useQueryClient();
  const t = useTranslations('admin.betaNotes');
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: TBetaNoteStatus }) => setBetaNoteStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.betaNotes.all });
      toast.success(t('statusSaved'));
    },
    onError: () => toast.error(t('saveError')),
  });
}

/** An object URL for one note's screenshot, fetched only while it is shown and released afterwards. */
export function useBetaNoteScreenshot(id: string, isShown: boolean) {
  const query = useQuery({
    queryKey: [...queryKeys.betaNotes.all, 'screenshot', id],
    queryFn: () => getBetaNoteScreenshot(id),
    enabled: isShown,
    staleTime: Infinity,
  });
  const url = useMemo(() => (query.data ? URL.createObjectURL(query.data) : null), [query.data]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  return { url, isLoading: query.isLoading, isError: query.isError };
}
