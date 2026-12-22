'use client';

import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { getAccountSecurity, getAuthConfig } from '@/lib/api/account-security';
import { setAccessToken } from '@/lib/api-client';
import { reportFailure } from '@/lib/errors';
import { queryKeys } from '@/lib/query-keys';
import { accountFailure } from '../account-failure';
import { rememberSessionHint } from '../session-hint';
import { useSession } from './useSession';

/** Whether links by e-mail are available: `undefined` until known. */
export function useEmailEnabled(): boolean | undefined {
  const { data } = useQuery({ queryKey: queryKeys.authConfig, queryFn: getAuthConfig, staleTime: Infinity });
  return data?.emailEnabled;
}

/** The member's address, whether it is confirmed, and the signed-in devices. */
export function useAccountSecurity() {
  const { user } = useSession();
  return useQuery({
    queryKey: queryKeys.accountSecurity(user?.id ?? ''),
    queryFn: getAccountSecurity,
    enabled: user !== null,
  });
}

/** The message of a refused account request, in the page's language; the details go to the console. */
export function useAccountFailureText() {
  const tAccount = useTranslations('account.error');
  const tFeedback = useTranslations('feedback.error');
  return useCallback(
    (scope: string, error: unknown): string => {
      const failure = accountFailure(error);
      if (failure.scope === 'account') return tAccount(failure.key);
      reportFailure(scope, error);
      return tFeedback(failure.key);
    },
    [tAccount, tFeedback],
  );
}

/**
 * The API ended every session (a reset, «لم أكن أنا»): this browser is a guest now. What it holds of the account stays,
 * hidden until the same account signs in (`usePracticeAccess`), so nothing not saved yet is lost.
 */
export function useForgetEndedSession() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    setAccessToken(null);
    rememberSessionHint(false);
    queryClient.setQueryData(queryKeys.session, null);
  }, [queryClient]);
}
