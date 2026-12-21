import { setRequestLocale } from 'next-intl/server';
import { NotificationsReviewView } from '@/features/curation/components/notifications/NotificationsReviewView';

export default async function AdminNotificationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <NotificationsReviewView />;
}
