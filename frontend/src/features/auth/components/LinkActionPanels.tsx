'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/shared/kit/button';
import { buttonVariants } from '@/components/shared/kit/button/variants';
import { Link } from '@/i18n/navigation';
import { confirmEmail, restoreEmail } from '@/lib/api/account-security';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { linkFailure, type LinkFailureKey } from '../account-failure';
import { useAccountFailureText, useForgetEndedSession } from '../hooks/useAccountSecurity';
import { useLinkToken } from '../hooks/useLinkToken';
import { useSession } from '../hooks/useSession';
import { DoneNote, FormFailure, InlineEmail } from './AccountFormParts';
import { DeadLink } from './DeadLink';
import { NewPasswordForm } from './NewPasswordForm';

/** One press that spends the link this page was opened with. Never on opening: mail scanners open links. */
function useLinkAction<T>(scope: string, act: (token: string) => Promise<T>) {
  const token = useLinkToken();
  const failureText = useAccountFailureText();
  const [isPending, setIsPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [deadReason, setDeadReason] = useState<LinkFailureKey | null>(null);
  const [result, setResult] = useState<T | null>(null);

  async function handlePress() {
    if (!token) return;
    setIsPending(true);
    setFailure(null);
    try {
      setResult(await act(token));
    } catch (error) {
      const reason = linkFailure(error);
      if (reason) setDeadReason(reason);
      else setFailure(failureText(scope, error));
    } finally {
      setIsPending(false);
    }
  }

  return { isReading: token === undefined, deadReason: token === null ? ('missing' as const) : deadReason, isPending, failure, result, handlePress };
}

interface ILinkPressProps {
  lead: string;
  submit: string;
  failure: string | null;
  isPending: boolean;
  onPress: () => Promise<void>;
}

function LinkPress({ lead, submit, failure, isPending, onPress }: ILinkPressProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-base leading-7">{lead}</p>
      <FormFailure>{failure}</FormFailure>
      <Button className="w-full" loading={isPending} onClick={() => void onPress()}>
        {submit}
      </Button>
    </div>
  );
}

/** «أكّد بريدي»: the address of a new account, or the new one of an account that is moving. */
export function VerifyEmailPanel() {
  const t = useTranslations('account.verify');
  const queryClient = useQueryClient();
  const { user, retrySession } = useSession();
  const { isReading, deadReason, result, handlePress, ...press } = useLinkAction('email confirmation', async (token) => {
    const confirmed = await confirmEmail(token);
    // Signed in here: the settings show the address as it is now.
    if (user) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.accountSecurity(user.id) });
      if (confirmed.changed) retrySession();
    }
    return confirmed;
  });

  if (isReading) return null;
  if (result) {
    return (
      <div className="flex flex-col gap-6">
        <DoneNote>{result.changed ? t.rich('changed', { email: () => <InlineEmail email={result.email} /> }) : t('done')}</DoneNote>
        <p className="text-sm leading-6 text-muted-foreground">{t('doneHint')}</p>
        <Link href="/" className={cn(buttonVariants(), 'w-full')}>
          {t('openThekra')}
        </Link>
      </div>
    );
  }
  if (deadReason) return <DeadLink reason={deadReason} href="/settings/security" />;
  return <LinkPress lead={t('lead')} submit={t('submit')} onPress={handlePress} {...press} />;
}

/** «لم أكن أنا»: the old address back and every device out, then the new password on the same page. */
export function NotMePanel() {
  const t = useTranslations('account.notMe');
  const tForgot = useTranslations('account.forgot');
  const forgetEndedSession = useForgetEndedSession();
  const { isReading, deadReason, result, handlePress, ...press } = useLinkAction('email restore', async (token) => {
    const restored = await restoreEmail(token);
    forgetEndedSession();
    return restored;
  });

  if (isReading) return null;
  if (result) {
    return (
      <div className="flex flex-col gap-6">
        <DoneNote>{t('done')}</DoneNote>
        <NewPasswordForm token={result.resetToken} />
      </div>
    );
  }
  if (deadReason) return <DeadLink reason={deadReason} href="/forgot-password" label={tForgot('link')} />;
  return <LinkPress lead={t('lead')} submit={t('submit')} onPress={handlePress} {...press} />;
}
