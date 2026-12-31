'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { MethodConfig } from '@thekra/practice-core';
import { queryKeys } from '@/lib/query-keys';
import { adminGetPracticeMethod, adminUpdatePracticeMethod } from '@/lib/api/admin-practice-method';

export function useAdminPracticeMethod() {
  return useQuery({
    queryKey: queryKeys.adminPracticeMethod,
    queryFn: async () => (await adminGetPracticeMethod()).data,
  });
}

export function useAdminUpdatePracticeMethod() {
  const qc = useQueryClient();
  const t = useTranslations('admin.practiceMethod');
  return useMutation({
    mutationFn: (config: MethodConfig) => adminUpdatePracticeMethod(config),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.adminPracticeMethod });
      void qc.invalidateQueries({ queryKey: queryKeys.practice.method });
      toast.success(t('saved'));
    },
    onError: () => toast.error(t('saveError')),
  });
}
