import { useTranslations } from 'next-intl';
import { formatDigits } from '@/lib/format/digits';

/** «٣٠ دقيقة»، «دقيقتان»: minutes in words (`practice.addFlow.load.minutes`). */
export function useMinutesText(): (n: number) => string {
  const t = useTranslations('practice.addFlow.load');
  return (n) => t('minutes', { count: n, n: formatDigits(n) });
}
