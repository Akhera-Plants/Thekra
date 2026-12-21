'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

interface INotificationPreviewProps {
  title: string;
  body: string;
  locale: 'ar' | 'en';
  /** A word above the card («المعتمد الآن», «التعديل المنتظر»…). */
  label?: React.ReactNode;
  className?: string;
}

/**
 * One notification as a phone shows it on the lock screen: the app's mark and name, «الآن», the title, then the body.
 * The body is shown whole (a phone may cut it after two lines) so the owner reads every word he approves.
 */
export function NotificationPreview({ title, body, locale, label, className }: INotificationPreviewProps) {
  const t = useTranslations('admin.notifications');
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  return (
    <figure className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {label ? <figcaption className="text-xs text-muted-foreground">{label}</figcaption> : null}
      <div lang={locale} dir={dir} className="flex flex-col gap-1 rounded-2xl border border-border bg-card px-3.5 py-3 shadow-xs">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span aria-hidden className="grid size-5 place-items-center rounded-md bg-primary font-arabic-ui text-[0.65rem] leading-none text-primary-foreground">
            ذ
          </span>
          <span className="font-medium">{t('appName', { locale })}</span>
          <span className="ms-auto">{t('now', { locale })}</span>
        </div>
        <p className={cn('text-sm font-semibold text-foreground', locale === 'ar' && 'font-arabic-ui')}>{title}</p>
        <p className={cn('text-sm leading-6 text-foreground/90 text-pretty', locale === 'ar' && 'font-arabic-ui')}>{body}</p>
      </div>
    </figure>
  );
}
