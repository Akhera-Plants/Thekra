/** Account safety: what the account endpoints refuse, and the member's address and signed-in devices. */
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { fetchAccountSecurity, fetchAuthConfig } from '../api/auth';
import { queryKeys } from '../query-keys';
import { useAuthStore } from '../stores/auth-store';
import { ApiError } from '../types/api';

/** The rule of a password chosen anywhere (the same as the API's). */
export const PASSWORD_MIN = 10;

export function looksLikeEmail(value: string): boolean {
  return /^\S+@\S+\.\S+$/.test(value.trim());
}

const REFUSALS = {
  INVALID_CREDENTIALS: 'account.error.wrongPassword',
  EMAIL_UNCHANGED: 'account.error.sameEmail',
  EMAIL_DISABLED: 'account.error.emailOff',
  EMAIL_NOT_SENT: 'account.error.notSent',
} as const;

/** The i18n key that says why an account request failed. */
export function accountFailureKey(error: unknown) {
  if (!(error instanceof ApiError)) return 'errors.unknown' as const;
  if (error.code in REFUSALS) return REFUSALS[error.code as keyof typeof REFUSALS];
  if (error.status === 429) return 'account.error.rateLimited' as const;
  return error.status === 0 ? ('errors.network' as const) : ('errors.unknown' as const);
}

/** Whether links by e-mail are available: `undefined` until known. */
export function useEmailEnabled(): boolean | undefined {
  return useQuery({ queryKey: queryKeys.authConfig, queryFn: fetchAuthConfig, staleTime: Infinity }).data?.emailEnabled;
}

/**
 * The address, whether it is confirmed, and the devices. Asked again when the member comes back to the screen or to the
 * app: the links in the messages are pressed on the website.
 */
export function useAccountSecurity() {
  const userId = useAuthStore((s) => s.user?.id);
  const setEmail = useAuthStore((s) => s.setEmail);
  const query = useQuery({
    queryKey: queryKeys.accountSecurity(userId ?? ''),
    queryFn: fetchAccountSecurity,
    enabled: userId !== undefined,
    staleTime: 0,
  });
  const { refetch } = query;
  const email = query.data?.email;

  useEffect(() => {
    if (email) setEmail(email);
  }, [email, setEmail]);

  useFocusEffect(
    useCallback(() => {
      if (userId === undefined) return;
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') void refetch();
      });
      return () => subscription.remove();
    }, [userId, refetch]),
  );
  return query;
}
