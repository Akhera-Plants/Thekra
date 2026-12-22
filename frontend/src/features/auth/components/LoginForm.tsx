'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { useForm } from 'react-hook-form';
import { z } from '@/lib/zod';
import { toast } from 'sonner';

import { Button } from '@/components/shared/kit/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { failureKey } from '@/lib/errors';
import { useEmailEnabled } from '../hooks/useAccountSecurity';
import { useLogin } from '../hooks/useLogin';
import { nextPathFromLocation } from '../next-path';
import { FormFailure } from './AccountFormParts';

function loginSchema(t: (key: string) => string) {
  return z.object({
    email: z.email({ error: t('emailInvalid') }),
    password: z.string().min(1, { error: t('passwordRequired') }),
  });
}

type LoginFormValues = z.infer<ReturnType<typeof loginSchema>>;

interface LoginFormProps {
  /** Where to go after a successful sign-in. Defaults to home. */
  redirectTo?: string;
}

export function LoginForm({ redirectTo = '/' }: LoginFormProps) {
  const t = useTranslations('auth');
  const tFeedback = useTranslations('feedback');
  const tForgot = useTranslations('account.forgot');
  const isEmailEnabled = useEmailEnabled();
  const router = useRouter();
  const { mutateAsync: login, isPending } = useLogin();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema(t)),
    defaultValues: { email: '', password: '' },
  });

  // «سجّل الدخول» from a taken email on the register form carries the typed email here (`?email=`).
  useEffect(() => {
    const carried = new URLSearchParams(window.location.search).get('email');
    if (carried) form.setValue('email', carried);
  }, [form]);

  async function onSubmit(values: LoginFormValues) {
    form.clearErrors('root.server');
    try {
      await login(values);
      toast.success(t('loginSuccess'));
      router.push(nextPathFromLocation(redirectTo));
      router.refresh();
    } catch (err) {
      // Never the raw API text: connection-type failures get the shared localised message. It stays above the button
      // until the next try, not in a toast that fades (round 9, و28).
      const kind = failureKey(err);
      form.setError('root.server', {
        message:
          kind === 'network' || kind === 'timeout' || kind === 'server' || kind === 'rateLimited'
            ? tFeedback(`error.${kind}`)
            : t('loginError'),
      });
    }
  }
  const serverError = form.formState.errors.root?.server?.message;

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('email')}</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder={t('emailPlaceholder')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('password')}</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  reveal="password"
                  autoComplete="current-password"
                  placeholder={t('passwordPlaceholder')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormFailure>{serverError}</FormFailure>
        <Button type="submit" variant="solid" tone="primary" size="md" className="w-full" disabled={isPending}>
          {isPending ? t('signingIn') : t('signIn')}
        </Button>
        {isEmailEnabled ? (
          <Link href="/forgot-password" className="inline-flex min-h-11 items-center self-center text-sm font-medium underline underline-offset-2">
            {tForgot('link')}
          </Link>
        ) : null}
      </form>
    </Form>
  );
}
