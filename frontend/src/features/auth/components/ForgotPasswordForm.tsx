'use client';

import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/shared/kit/button';
import { buttonVariants } from '@/components/shared/kit/button/variants';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Link } from '@/i18n/navigation';
import { requestPasswordReset } from '@/lib/api/account-security';
import { cn } from '@/lib/utils';
import { z } from '@/lib/zod';
import { useAccountFailureText, useEmailEnabled } from '../hooks/useAccountSecurity';
import { DoneNote, FormFailure } from './AccountFormParts';

/** «نسيت كلمة المرور»: one answer whether the address has an account or not. */
export function ForgotPasswordForm() {
  const t = useTranslations('account.forgot');
  const tAuth = useTranslations('auth');
  const failureText = useAccountFailureText();
  const isEmailOff = useEmailEnabled() === false;
  const [failure, setFailure] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);
  const schema = useMemo(() => z.object({ email: z.email({ error: tAuth('emailInvalid') }) }), [tAuth]);
  const form = useForm<{ email: string }>({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  async function handleSubmit({ email }: { email: string }) {
    setFailure(null);
    try {
      await requestPasswordReset(email);
      setIsSent(true);
    } catch (error) {
      setFailure(failureText('password reset request', error));
    }
  }

  const backToLogin = (
    <Link href="/login" className={cn(buttonVariants({ variant: 'outline', tone: 'neutral' }), 'w-full')}>
      {t('backToLogin')}
    </Link>
  );
  if (isSent || isEmailOff) {
    return (
      <div className="flex flex-col gap-6">
        {isSent ? <DoneNote>{t('sent')}</DoneNote> : <p className="text-base leading-7">{t('off')}</p>}
        {backToLogin}
      </div>
    );
  }
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4" noValidate>
        <p className="text-base leading-7">{t('lead')}</p>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tAuth('email')}</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" placeholder={tAuth('emailPlaceholder')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormFailure>{failure}</FormFailure>
        <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
          {t('submit')}
        </Button>
        {backToLogin}
      </form>
    </Form>
  );
}
