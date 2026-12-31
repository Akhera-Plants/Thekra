'use client';

import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/shared/kit/button';
import { Form } from '@/components/ui/form';
import { useRouter } from '@/i18n/navigation';
import { resetPassword } from '@/lib/api/account-security';
import { z } from '@/lib/zod';
import { linkFailure, type LinkFailureKey } from '../account-failure';
import { useAccountFailureText, useForgetEndedSession } from '../hooks/useAccountSecurity';
import { useLinkToken } from '../hooks/useLinkToken';
import { FormFailure, newPasswordRule, PasswordField } from './AccountFormParts';
import { DeadLink } from './DeadLink';

interface INewPasswordFormProps {
  token: string;
  lead?: string;
}

/** Spends a reset token: the new password, then «تسجيل الدخول». */
export function NewPasswordForm({ token, lead }: INewPasswordFormProps) {
  const t = useTranslations('account.reset');
  const tAuth = useTranslations('auth');
  const router = useRouter();
  const failureText = useAccountFailureText();
  const forgetEndedSession = useForgetEndedSession();
  const [failure, setFailure] = useState<string | null>(null);
  const [deadReason, setDeadReason] = useState<LinkFailureKey | null>(null);
  const schema = useMemo(() => z.object({ newPassword: newPasswordRule(tAuth) }), [tAuth]);
  const form = useForm<{ newPassword: string }>({ resolver: zodResolver(schema), defaultValues: { newPassword: '' } });

  async function handleSubmit({ newPassword }: { newPassword: string }) {
    setFailure(null);
    try {
      await resetPassword(token, newPassword);
    } catch (error) {
      const reason = linkFailure(error);
      if (reason) setDeadReason(reason);
      else setFailure(failureText('password reset', error));
      return;
    }
    forgetEndedSession();
    toast.success(t('done'));
    router.replace('/login');
  }

  if (deadReason) return <DeadLink reason={deadReason} href="/forgot-password" />;
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4" noValidate>
        {lead ? <p className="text-base leading-7">{lead}</p> : null}
        <PasswordField control={form.control} name="newPassword" label={t('newPassword')} autoComplete="new-password" />
        <FormFailure>{failure}</FormFailure>
        <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
          {t('submit')}
        </Button>
        <p className="text-sm leading-6 text-muted-foreground">{t('vaultNote')}</p>
      </form>
    </Form>
  );
}

export function ResetPasswordPanel() {
  const t = useTranslations('account.reset');
  const token = useLinkToken();
  if (token === undefined) return null;
  if (token === null) return <DeadLink reason="missing" href="/forgot-password" />;
  return <NewPasswordForm key={token} token={token} lead={t('lead')} />;
}
