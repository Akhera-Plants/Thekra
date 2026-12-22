'use client';

import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { z } from '@/lib/zod';

/** The rule of a password chosen anywhere (the same as the API's). */
export function newPasswordRule(t: (key: 'passwordMin' | 'passwordMax') => string) {
  return z.string().min(10, { error: t('passwordMin') }).max(128, { error: t('passwordMax') });
}

interface IPasswordFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  /** `new-password` shows the rule under the field before the first try. */
  autoComplete: 'current-password' | 'new-password';
}

export function PasswordField<T extends FieldValues>({ control, name, label, autoComplete }: IPasswordFieldProps<T>) {
  const t = useTranslations('auth');
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input type="password" reveal="password" autoComplete={autoComplete} {...field} />
          </FormControl>
          {autoComplete === 'new-password' && !fieldState.error ? <p className="text-sm text-muted-foreground">{t('passwordHint')}</p> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** Why the request was refused. It stays above the button until the next try. */
export function FormFailure({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/40 px-3 py-2.5 text-sm leading-6 text-destructive">
      <CircleAlert aria-hidden className="mt-1 size-4 shrink-0" />
      {children}
    </p>
  );
}

/** An address inside a sentence: kept in one piece, and broken only when it is wider than the line. */
export function InlineEmail({ email }: { email: string }) {
  return (
    <bdi dir="ltr" className="inline-block max-w-full [overflow-wrap:anywhere]">
      {email}
    </bdi>
  );
}

/** What was done, where the form was. */
export function DoneNote({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-start gap-2 text-base leading-7">
      <CircleCheck aria-hidden className="mt-1 size-5 shrink-0 text-primary-text" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </p>
  );
}
