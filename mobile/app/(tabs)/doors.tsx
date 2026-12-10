/**
 * «الأبواب»: a tab of the trial layouts only («المزيد» › «شكل التطبيق للتجربة»; docs/research/ui-alternatives/directions
 * t1.html and t2.html); the current app keeps it out of the bar. «ما الذي في قلبك الآن؟» opens the sins list with its
 * search, then the three reading lists with their counts (the same queries as their screens, so the cache is shared),
 * then «في لحظات مثل هذه» (the home's own section).
 */

import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, DoorOpen, Leaf, Search } from 'lucide-react-native';
import { useBranches } from '@/lib/api/branches';
import { useGoodDeeds } from '@/lib/api/good-deeds';
import { useSins } from '@/lib/api/sins';
import { useHubDays } from '@/lib/practice/use-habits-hub';
import { AppHeader } from '@/components/nav/AppHeader';
import { HomeSection } from '@/components/home/HomeSections';
import { ListRow, PageHeader, Screen, SectionDivider } from '@/ui';

const LIST_QUERY = { sort: 'quoteCount', limit: 100 } as const;
const BRANCHES_QUERY = { limit: 100 };

const openSins = () => router.push('/sins');
const openDeeds = () => router.push('/good-deeds');
const openBranches = () => router.push('/branches');

const countOf = (list: readonly unknown[] | undefined) => (list ? String(list.length) : undefined);

export default function DoorsScreen() {
  const { t } = useTranslation();
  const { today } = useHubDays();
  const sins = useSins(LIST_QUERY);
  const deeds = useGoodDeeds(LIST_QUERY);
  const branches = useBranches(BRANCHES_QUERY);
  return (
    <Screen>
      <AppHeader />
      <PageHeader title={t('tabs.doors')} />
      <ListRow icon={Search} title={t('homeLayout.doors.search')} hint={t('homeLayout.doors.searchHint')} onPress={openSins} last />
      <SectionDivider />
      <View>
        <ListRow icon={DoorOpen} title={t('home.sinEntryLabel')} value={countOf(sins.data)} onPress={openSins} />
        <ListRow icon={Leaf} title={t('home.deedEntryLabel')} value={countOf(deeds.data)} onPress={openDeeds} />
        <ListRow icon={BookOpen} title={t('home.branchEntryLabel')} value={countOf(branches.data)} onPress={openBranches} last />
      </View>
      <HomeSection name="moments" today={today} before={<SectionDivider />} />
    </Screen>
  );
}
