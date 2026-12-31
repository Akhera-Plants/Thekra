/**
 * «الأمان وكلمة المرور», as on the website: the address and its confirmation, the password, then the devices, each with
 * its own action. The links in the messages open the website.
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { endOtherSessions, sendEmailVerification } from '@/lib/api/auth';
import { accountFailureKey, useAccountSecurity } from '@/lib/auth/account-security';
import { shortDateTime } from '@/lib/practice/format';
import { queryKeys } from '@/lib/query-keys';
import { useAuthStore } from '@/lib/stores/auth-store';
import type { AccountSecurityDto } from '@/lib/types/api';
import { space, useStyles } from '@/theme';
import { Button, ErrorState, ErrorText, ListRow, SectionDivider, Skeleton, Text, toast } from '@/ui';
import { ChangeEmailForm, ChangePasswordForm } from './AccountSecurityForms';

const makeStyles = () => ({
  page: { gap: space.xl },
  section: { gap: space.md },
  loading: { gap: space.lg },
});

export function AccountSecurity() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { data, error, isError, refetch } = useAccountSecurity();
  if (isError && !data) return <ErrorState message={t(accountFailureKey(error))} onRetry={() => void refetch()} />;
  if (!data) {
    return (
      <View style={styles.loading}>
        <Skeleton width="40%" height={20} />
        <Skeleton width="70%" />
        <Skeleton width="50%" height={44} />
      </View>
    );
  }
  return (
    <View style={styles.page}>
      <EmailSection security={data} />
      <SectionDivider />
      <PasswordSection />
      <SectionDivider />
      <DevicesSection sessions={data.sessions} />
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** One request of a section's button, and what it was refused for. */
function useAccountAction(act: () => Promise<void>, doneText: string) {
  const { t } = useTranslation();
  const [isPending, setIsPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function handlePress() {
    setIsPending(true);
    setFailure(null);
    try {
      await act();
      toast(doneText);
    } catch (error) {
      setFailure(t(accountFailureKey(error)));
    } finally {
      setIsPending(false);
    }
  }
  return { isPending, failure, handlePress };
}

function EmailSection({ security }: { security: AccountSecurityDto }) {
  const { t } = useTranslation();
  const [isChanging, setIsChanging] = useState(false);
  const verification = useAccountAction(sendEmailVerification, t('account.email.sent'));
  const { emailEnabled, email, emailVerified, pendingEmail } = security;

  // With e-mail off nothing can be confirmed or changed, so the address stands alone.
  if (!emailEnabled) {
    return (
      <Section title={t('account.email.title')}>
        <ListRow title={email} ltrTitle last />
      </Section>
    );
  }
  return (
    <Section title={t('account.email.title')}>
      <ListRow title={email} ltrTitle hint={t(emailVerified ? 'account.email.verified' : 'account.email.unverified')} last />
      {emailVerified ? null : (
        <Text variant="small" tone="muted">
          {t('account.email.unverifiedHint')}
        </Text>
      )}
      {pendingEmail && !isChanging ? <Text variant="small">{t('account.email.pending', { email: pendingEmail })}</Text> : null}
      {verification.failure ? <ErrorText>{verification.failure}</ErrorText> : null}
      {isChanging ? (
        <ChangeEmailForm onClose={() => setIsChanging(false)} />
      ) : (
        <>
          {emailVerified ? null : (
            <Button label={t('account.email.send')} onPress={() => void verification.handlePress()} loading={verification.isPending} variant="outline" />
          )}
          <Button label={t('account.email.change')} onPress={() => setIsChanging(true)} variant="outline" />
        </>
      )}
    </Section>
  );
}

function PasswordSection() {
  const { t } = useTranslation();
  const [isChanging, setIsChanging] = useState(false);
  return (
    <Section title={t('account.password.title')}>
      <Text variant="small" tone="muted">
        {t('account.password.hint')}
      </Text>
      {isChanging ? (
        <ChangePasswordForm onClose={() => setIsChanging(false)} />
      ) : (
        <Button label={t('account.password.change')} onPress={() => setIsChanging(true)} variant="outline" />
      )}
    </Section>
  );
}

function DevicesSection({ sessions }: { sessions: AccountSecurityDto['sessions'] }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id ?? '');
  const ending = useAccountAction(async () => {
    await endOtherSessions();
    await queryClient.invalidateQueries({ queryKey: queryKeys.accountSecurity(userId) });
  }, t('account.devices.ended'));

  if (sessions.every((session) => session.current)) {
    return (
      <Section title={t('account.devices.title')}>
        <Text variant="small" tone="muted">
          {t('account.devices.onlyThis')}
        </Text>
      </Section>
    );
  }
  const thisDeviceFirst = [...sessions].sort((a, b) => Number(b.current) - Number(a.current));
  return (
    <Section title={t('account.devices.title')}>
      <View>
        {thisDeviceFirst.map((session) => (
          <ListRow
            key={session.lastUsedAt}
            title={t(session.current ? 'account.devices.this' : 'account.devices.other')}
            hint={t('account.devices.lastUsed', { time: shortDateTime(session.lastUsedAt) })}
          />
        ))}
      </View>
      <Text variant="small" tone="muted">
        {t('account.devices.hint')}
      </Text>
      {ending.failure ? <ErrorText>{ending.failure}</ErrorText> : null}
      <Button label={t('account.devices.endOthers')} onPress={() => void ending.handlePress()} loading={ending.isPending} variant="destructive" />
    </Section>
  );
}
