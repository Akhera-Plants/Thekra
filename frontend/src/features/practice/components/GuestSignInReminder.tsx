'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { countChanges, localChanges } from '@thekra/practice-core';
import { Link, usePathname } from '@/i18n/navigation';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { Button } from '@/components/shared/kit/button';
import { useSession } from '@/features/auth/hooks/useSession';
import { signInReminderDue, updatePrefs } from '@/lib/practice/local-store';
import { useShownPracticeStore } from '../hooks/usePracticeStore';
import { useSignInHrefs } from '../hooks/useSignInHref';
import { habitsTabOf } from './tabs/habits-tabs';

const noSubscribe = () => () => {};

/**
 * The calm sign-in reminder at the top of «عاداتي» (owner 2026-12-11, as in the app). The practice pages are
 * local-first: a guest keeps habits, prayers, periodic acts and read marks in this browser. When a guest has such data
 * (anything a first sign-in would upload, practice-core `localChanges`), this card says it lives in this browser only, at
 * most once every `SIGN_IN_REMINDER_DAYS` days (device pref `signInReminderAt`, stamped when it shows). «سجّل الدخول»
 * opens the sign-in and comes back to this tab; «لاحقًا» closes it until it is due again. After the sign-in the account
 * sync adopts the browser's data (sync-controller: a copy with no owner is the guest's and is pushed). Never for a store
 * linked to an account: that one is not shown at all without its sign-in (`useShownPracticeStore`).
 * On «فرائضي», while the card is not shown, a guest reads one line instead (owner round 8, R7): what the tab holds is in
 * this browser, and signing in syncs it. Never both, so the same words never stand twice on the page.
 */
export function GuestSignInReminder() {
  const t = useTranslations('practice.guestReminder');
  const { isAuthenticated, isLoading } = useSession();
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const snapshot = useShownPracticeStore();
  const hrefs = useSignInHrefs();
  const store = snapshot?.store;
  const hasLocalData = useMemo(() => (store ? countChanges(localChanges(store)) > 0 : false), [store]);
  // Decided once per visit, so stamping the time does not hide the card it has just shown.
  const [isDue, setIsDue] = useState<boolean | null>(null);
  if (snapshot && isDue === null) setIsDue(signInReminderDue(snapshot.prefs.signInReminderAt, new Date()));
  const [isDismissed, setIsDismissed] = useState(false);
  const isGuest = mounted && !isLoading && !isAuthenticated;
  const isVisible = isGuest && hasLocalData && isDue === true && !isDismissed;
  const isOnPrayers = habitsTabOf(usePathname()) === 'prayers';

  useEffect(() => {
    if (isVisible) updatePrefs((prefs) => ({ ...prefs, signInReminderAt: new Date().toISOString() }));
  }, [isVisible]);

  if (!isVisible) {
    if (!isGuest || !isOnPrayers) return null;
    return (
      <div className="mb-6">
        <p className="text-sm leading-7 text-muted-foreground">
          {t.rich('prayersLine', {
            link: (chunks) => (
              <Link href={hrefs.login} className="font-medium text-primary-text underline-offset-4 hover:underline">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </div>
    );
  }
  return (
    <section aria-label={t('label')} className="mb-6 flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4">
      <p className="text-base leading-7">{t('text')}</p>
      <ActionPair layout="hug">
        <Button asChild variant="outline">
          <Link href={hrefs.login}>{t('signIn')}</Link>
        </Button>
        <Button variant="ghost" tone="neutral" onClick={() => setIsDismissed(true)}>
          {t('later')}
        </Button>
      </ActionPair>
    </section>
  );
}
