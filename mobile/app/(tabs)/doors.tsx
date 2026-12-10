/**
 * «الأبواب»: a tab of the trial layouts only («المزيد» › «شكل التطبيق للتجربة»; docs/research/ui-alternatives/directions
 * t1.html and t2.html); the current app keeps it out of the bar. The home's own «أبواب الخير» section (the three door
 * cards, as on the current home; owner 2026-12-10), then «المحفوظات» under them: what the member kept from these
 * doors, its one place in the trial layouts («حسابي» leaves it out, `moreMenuFor`). A guest is asked to sign in first.
 */

import React from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Bookmark } from 'lucide-react-native';
import { isSignedIn, openSignIn } from '@/lib/auth/require-sign-in';
import { moreAction, moreItem } from '@/lib/nav/more-menu';
import { useHubDays } from '@/lib/practice/use-habits-hub';
import { AppHeader } from '@/components/nav/AppHeader';
import { HomeSection } from '@/components/home/HomeSections';
import { ListRow, PageHeader, Screen, SectionDivider } from '@/ui';

const SAVED = moreItem('saved');

function openSaved() {
  const action = moreAction(SAVED, isSignedIn());
  if (action.kind === 'signIn') openSignIn(action.next);
  else router.push(action.href);
}

export default function DoorsScreen() {
  const { t } = useTranslation();
  const { today } = useHubDays();
  return (
    <Screen>
      <AppHeader />
      <PageHeader title={t('tabs.doors')} />
      <HomeSection name="doors" today={today} />
      <SectionDivider />
      <ListRow icon={Bookmark} title={t(SAVED.labelKey)} hint={t('favorites.lead')} onPress={openSaved} last />
    </Screen>
  );
}
