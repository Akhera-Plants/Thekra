'use client';

import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { Button } from '@/components/shared/kit/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { DoneNote, FormFailure, newPasswordRule, PasswordField } from '@/features/auth/components/AccountFormParts';
import { useAccountFailureText } from '@/features/auth/hooks/useAccountSecurity';
import { useSession } from '@/features/auth/hooks/useSession';
import { changePassword, requestEmailChange } from '@/lib/api/account-security';
import { queryKeys } from '@/lib/query-keys';
import { z } from '@/lib/zod';

interface IAccountFormProps {
  onClose: () => void;
}

function FormActions({ submit, isSubmitting, onClose }: { submit: string; isSubmitting: boolean; onClose: () => void }) {
  const t = useTranslations('account.security');
  return (
    <ActionPair>
      <Button type="submit" loading={isSubmitting}>
        {submit}
      </Button>
      <Button type="button" variant="outline" tone="neutral" onClick={onClose}>
        {t('cancel')}
      </Button>
    </ActionPair>
  );
}

interface IChangePasswordValues {
  currentPassword: string;
  newPassword: string;
}

export function ChangePasswordForm({ onClose }: IAccountFormProps) {
  const t = useTranslations('account.password');
  const tSecurity = useTranslations('account.security');
  const tReset = useTranslations('account.reset');
  const tAuth = useTranslations('auth');
  const queryClient = useQueryClient();
  const { user, setSession } = useSession();
  const failureText = useAccountFailureText();
  const [failure, setFailure] = useState<string | null>(null);
  const schema = useMemo(
    () => z.object({ currentPassword: z.string().min(1, { error: tAuth('passwordRequired') }), newPassword: newPasswordRule(tAuth) }),
    [tAuth],
  );
  const form = useForm<IChangePasswordValues>({ resolver: zodResolver(schema), defaultValues: { currentPassword: '', newPassword: '' } });

  async function handleSubmit({ currentPassword, newPassword }: IChangePasswordValues) {
    if (!user) return;
    setFailure(null);
    try {
      const { accessToken } = await changePassword(currentPassword, newPassword);
      setSession({ user, accessToken });
    } catch (error) {
      setFailure(failureText('password change', error));
      return;
    }
    void queryClient.invalidateQueries({ queryKey: queryKeys.accountSecurity(user.id) });
    toast.success(t('changed'));
    onClose();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="flex w-full max-w-sm flex-col gap-4" noValidate>
        <PasswordField control={form.control} name="currentPassword" label={tSecurity('currentPassword')} autoComplete="current-password" />
        <PasswordField control={form.control} name="newPassword" label={tReset('newPassword')} autoComplete="new-password" />
        <FormFailure>{failure}</FormFailure>
        <FormActions submit={tReset('submit')} isSubmitting={form.formState.isSubmitting} onClose={onClose} />
      </form>
    </Form>
  );
}

interface IChangeEmailValues {
  newEmail: string;
  currentPassword: string;
}

/** The new address takes effect only after the link sent to it is pressed; the current one is told at once. */
export function ChangeEmailForm({ onClose }: IAccountFormProps) {
  const t = useTranslations('account.email');
  const tSecurity = useTranslations('account.security');
  const tAuth = useTranslations('auth');
  const failureText = useAccountFailureText();
  const [failure, setFailure] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);
  const schema = useMemo(
    () => z.object({ newEmail: z.email({ error: tAuth('emailInvalid') }), currentPassword: z.string().min(1, { error: tAuth('passwordRequired') }) }),
    [tAuth],
  );
  const form = useForm<IChangeEmailValues>({ resolver: zodResolver(schema), defaultValues: { newEmail: '', currentPassword: '' } });

  async function handleSubmit({ newEmail, currentPassword }: IChangeEmailValues) {
    setFailure(null);
    try {
      await requestEmailChange(currentPassword, newEmail);
      setIsSent(true);
    } catch (error) {
      setFailure(failureText('email change', error));
    }
  }

  if (isSent) return <DoneNote>{t('changeSent')}</DoneNote>;
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="flex w-full max-w-sm flex-col gap-4" noValidate>
        <FormField
          control={form.control}
          name="newEmail"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('newEmail')}</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <PasswordField control={form.control} name="currentPassword" label={tSecurity('currentPassword')} autoComplete="current-password" />
        <FormFailure>{failure}</FormFailure>
        <FormActions submit={t('changeSubmit')} isSubmitting={form.formState.isSubmitting} onClose={onClose} />
      </form>
    </Form>
  );
}
