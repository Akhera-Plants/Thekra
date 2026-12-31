import { setRequestLocale } from 'next-intl/server';
import { PracticeMethodView } from '@/features/curation/components/PracticeMethodView';

export default async function AdminPracticeMethodPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PracticeMethodView />;
}
