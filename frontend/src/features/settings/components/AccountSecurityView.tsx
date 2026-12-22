'use client';

import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { QueryErrorState } from '@/components/shared/feedback/QueryErrorState';
import { Button } from '@/components/shared/kit/button';
import { Skeleton } from '@/components/ui/skeleton';
import { FormFailure } from '@/features/auth/components/AccountFormParts';
import { useAccountFailureText, useAccountSecurity } from '@/features/auth/hooks/useAccountSecurity';
import { useSession } from '@/features/auth/hooks/useSession';
import { endOtherSessions, sendEmailVerification, type AccountSecurityDto } from '@/lib/api/account-security';
import { formatDateTime } from '@/lib/practice/format';
import { queryKeys } from '@/lib/query-keys';
import { ChangeEmailForm, ChangePasswordForm } from './AccountSecurityForms';

/** «الأمان وكلمة المرور»: the address, the password, then the devices, each with its one action. */
export function AccountSecurityView() {
  const { data, error, isError, refetch } = useAccountSecurity();
  if (isError && !data) return <QueryErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <SecuritySkeleton />;
  return (
    <div className="flex max-w-xl flex-col divide-y divide-border">
      <EmailSection security={data} />
      <PasswordSection />
      <DevicesSection sessions={data.sessions} />
    </div>
  );
}

function SecuritySkeleton() {
  return (
    <div aria-hidden className="flex max-w-xl flex-col gap-8">
      {['email', 'password', 'devices'].map((section) => (
        <div key={section} className="flex flex-col gap-3">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-6 w-64 max-w-full" />
          <Skeleton className="h-11 w-36" />
        </div>
      ))}
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`security-${id}`} className="flex flex-col items-start gap-3 py-8 first:pt-0">
      <h2 id={`security-${id}`} className="text-xl font-medium">
        {title}
      </h2>
      {children}
    </section>
  );
}

function EmailSection({ security }: { security: AccountSecurityDto }) {
  const t = useTranslations('account.email');
  const failureText = useAccountFailureText();
  const [isChanging, setIsChanging] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const isUnverified = !security.emailVerified;

  async function handleSend() {
    setIsSending(true);
    setFailure(null);
    try {
      await sendEmailVerification();
      toast.success(t('sent'));
    } catch (error) {
      setFailure(failureText('email verification', error));
    } finally {
      setIsSending(false);
    }
  }

  const address = (
    <bdi dir="ltr" className="min-w-0 [overflow-wrap:anywhere]">
      {security.email}
    </bdi>
  );
  // With e-mail off nothing can be confirmed or changed, so the address stands alone.
  if (!security.emailEnabled) {
    return (
      <Section id="email" title={t('title')}>
        {address}
      </Section>
    );
  }
  return (
    <Section id="email" title={t('title')}>
      <p className="flex max-w-full flex-wrap items-baseline gap-x-3">
        {address}
        <span className="text-sm text-muted-foreground">{t(isUnverified ? 'unverified' : 'verified')}</span>
      </p>
      {isUnverified ? <p className="text-sm leading-6 text-muted-foreground">{t('unverifiedHint')}</p> : null}
      {security.pendingEmail && !isChanging ? (
        <p className="text-sm leading-6">{t.rich('pending', { email: () => <bdi dir="ltr">{security.pendingEmail}</bdi> })}</p>
      ) : null}
      <FormFailure>{failure}</FormFailure>
      {isChanging ? (
        <ChangeEmailForm onClose={() => setIsChanging(false)} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {isUnverified ? (
            <Button variant="outline" loading={isSending} onClick={() => void handleSend()}>
              {t('send')}
            </Button>
          ) : null}
          <Button variant="outline" tone="neutral" onClick={() => setIsChanging(true)}>
            {t('change')}
          </Button>
        </div>
      )}
    </Section>
  );
}

function PasswordSection() {
  const t = useTranslations('account.password');
  const [isChanging, setIsChanging] = useState(false);
  return (
    <Section id="password" title={t('title')}>
      <p className="text-sm leading-6 text-muted-foreground">{t('hint')}</p>
      {isChanging ? (
        <ChangePasswordForm onClose={() => setIsChanging(false)} />
      ) : (
        <Button variant="outline" tone="neutral" onClick={() => setIsChanging(true)}>
          {t('change')}
        </Button>
      )}
    </Section>
  );
}

function DevicesSection({ sessions }: { sessions: AccountSecurityDto['sessions'] }) {
  const t = useTranslations('account.devices');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const queryClient = useQueryClient();
  const { user } = useSession();
  const failureText = useAccountFailureText();
  const [isEnding, setIsEnding] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function handleEndOthers() {
    setIsEnding(true);
    setFailure(null);
    try {
      await endOtherSessions();
      await queryClient.invalidateQueries({ queryKey: queryKeys.accountSecurity(user?.id ?? '') });
      toast.success(t('ended'));
    } catch (error) {
      setFailure(failureText('end other sessions', error));
    } finally {
      setIsEnding(false);
    }
  }

  if (sessions.every((session) => session.current)) {
    return (
      <Section id="devices" title={t('title')}>
        <p className="text-sm leading-6 text-muted-foreground">{t('onlyThis')}</p>
      </Section>
    );
  }
  const thisDeviceFirst = [...sessions].sort((a, b) => Number(b.current) - Number(a.current));
  return (
    <Section id="devices" title={t('title')}>
      <ul className="flex w-full flex-col divide-y divide-border">
        {thisDeviceFirst.map((session) => (
          <li key={session.lastUsedAt} className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 py-2">
            <span>{t(session.current ? 'this' : 'other')}</span>
            <span className="text-sm text-muted-foreground">{t('lastUsed', { time: formatDateTime(session.lastUsedAt, locale) })}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm leading-6 text-muted-foreground">{t('hint')}</p>
      <FormFailure>{failure}</FormFailure>
      <Button variant="outline" tone="destructive" loading={isEnding} onClick={() => void handleEndOthers()}>
        {t('endOthers')}
      </Button>
    </Section>
  );
}
