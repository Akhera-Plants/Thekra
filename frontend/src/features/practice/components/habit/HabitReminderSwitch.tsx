'use client';

import { useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { Plan } from '@thekra/practice-core';
import { Switch } from '@/components/shared/kit/switch';
import { useSession } from '@/features/auth/hooks/useSession';
import { Link } from '@/i18n/navigation';
import { notificationPrefsOf, updatePrefs } from '@/lib/practice/local-store';
import { resendPushPrefs } from '@/lib/push/web-push';
import type { WirdContext } from '../../hooks/useWirdContext';

/**
 * «تذكير هذه العادة» on the habit's own page (owner round 8, W9): the same switch as the habit's row in «التنبيهات»
 * (practice-core `mutedPlans`, sent with this browser's push subscription), so the member turns it off where they are.
 * While every habit reminder is off, the page says so and points to «التنبيهات» instead of a switch that does nothing.
 * Reminders on the website are for members («التنبيهات» is members-only), so a guest sees neither.
 */
export function HabitReminderSwitch({ plan, context }: { plan: Plan; context: WirdContext }) {
  const t = useTranslations('practice.habitPage.reminder');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const labelId = useId();
  const hintId = useId();
  const { isAuthenticated } = useSession();
  const notify = notificationPrefsOf(context.snapshot.prefs);
  const on = !notify.mutedPlans.includes(plan.id);

  function handleChange(next: boolean) {
    updatePrefs((p) => {
      const current = notificationPrefsOf(p);
      const others = current.mutedPlans.filter((id) => id !== plan.id);
      return { ...p, notify: { ...current, mutedPlans: next ? others : [...others, plan.id] } };
    });
    void resendPushPrefs(locale);
  }

  if (!isAuthenticated) return null;
  if (!notify.habits) {
    return (
      <p className="text-sm leading-7 text-muted-foreground">
        {t('allOff')}{' '}
        <Link href="/settings/notifications" className="text-link">
          {t('openSettings')}
        </Link>
      </p>
    );
  }
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 border-y border-border py-2">
      <span className="flex min-w-0 flex-col">
        <span id={labelId} className="text-base leading-7">
          {t('label')}
        </span>
        <span id={hintId} className="text-sm leading-6 text-muted-foreground">
          {on ? t('onHint') : t('offHint')}
        </span>
      </span>
      <Switch aria-labelledby={labelId} aria-describedby={hintId} checked={on} onCheckedChange={handleChange} />
    </div>
  );
}
