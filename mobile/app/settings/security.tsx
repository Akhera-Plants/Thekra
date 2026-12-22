/** Settings ← «الحساب» ← «الأمان وكلمة المرور»: the address, the password and the signed-in devices. */

import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AccountSecurity } from '@/components/settings/AccountSecurity';
import { useRequireSignIn } from '@/lib/auth/require-sign-in';
import { PageHeader, Screen } from '@/ui';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function SecuritySettingsScreen() {
  const { t } = useTranslation();
  const isSignedIn = useRequireSignIn('/settings/security');
  return (
    <Screen edges={['bottom']} keyboard>
      <Stack.Screen options={{ title: t('account.security.title') }} />
      <PageHeader title={t('account.security.title')} />
      {isSignedIn ? <AccountSecurity /> : null}
    </Screen>
  );
}
