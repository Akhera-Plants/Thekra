'use client';

import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/shared/kit/button/variants';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import type { LinkFailureKey } from '../account-failure';
import { FormFailure } from './AccountFormParts';

interface IDeadLinkProps {
  reason: LinkFailureKey | 'missing';
  /** Where a new link is asked for. */
  href: '/forgot-password' | '/settings/security';
  label?: string;
}

/** A link that cannot work any more: why, and the way to a new one. */
export function DeadLink({ reason, href, label }: IDeadLinkProps) {
  const t = useTranslations('account.link');
  return (
    <div className="flex flex-col gap-6">
      <FormFailure>{t(reason)}</FormFailure>
      <Link href={href} className={cn(buttonVariants(), 'w-full')}>
        {label ?? t('askNew')}
      </Link>
    </div>
  );
}
