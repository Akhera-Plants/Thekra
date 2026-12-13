import { setRequestLocale } from 'next-intl/server';
import { BetaNotesView } from '@/features/curation/components/beta-notes/BetaNotesView';

export default async function AdminBetaNotesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <BetaNotesView />;
}
