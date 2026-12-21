'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getAdminUsers } from '@/lib/api/admin-users';
import { queryKeys } from '@/lib/query-keys';

export function useAdminUsers(query: { page: number; limit: number }) {
  return useQuery({
    queryKey: queryKeys.adminUsers.list(query),
    queryFn: () => getAdminUsers(query),
    placeholderData: keepPreviousData,
  });
}
