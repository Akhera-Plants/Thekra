/**
 * «الأبواب»: a tab of the trial layouts only («المزيد» › «شكل التطبيق للتجربة»; docs/research/ui-alternatives/directions
 * t1.html and t2.html); the current app keeps it out of the bar. «ما الذي في قلبك الآن؟» opens the sins list with its
 * search, then the home's own «أبواب الخير» section (the three door cards, as on the current home; owner 2026-12-10),
 * then «في لحظات مثل هذه» (the home's own section).
 */

import React from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react-native';
import { useHubDays } from '@/lib/practice/use-habits-hub';
import { AppHeader } from '@/components/nav/AppHeader';
import { HomeSection } from '@/components/home/HomeSections';
import { ListRow, PageHeader, Screen, SectionDivider } from '@/ui';

const openSins = () => router.push('/sins');

export default function DoorsScreen() {
  const { t } = useTranslation();
  const { today } = useHubDays();
  return (
    <Screen>
      <AppHeader />
      <PageHeader title={t('tabs.doors')} />
      <ListRow icon={Search} title={t('homeLayout.doors.search')} hint={t('homeLayout.doors.searchHint')} onPress={openSins} last />
      <HomeSection name="doors" today={today} before={<SectionDivider />} />
      <HomeSection name="moments" today={today} before={<SectionDivider />} />
    </Screen>
  );
}
