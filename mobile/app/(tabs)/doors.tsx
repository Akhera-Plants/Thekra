/**
 * «الأبواب»: a tab of the trial layouts only («المزيد» › «شكل التطبيق للتجربة»; docs/research/ui-alternatives/directions
 * t1.html and t2.html); the current app keeps it out of the bar. The home's own «أبواب الخير» section (the three door
 * cards, as on the current home; owner 2026-12-10). Two icon buttons sit on the title's row, opposite «الأبواب» (owner
 * 2026-12-11): «المحفوظات», what the member kept (its one place in the trial layouts, «حسابي» leaves it out,
 * `moreMenuFor`; a guest is asked to sign in first), and beside it «المقروء», every text marked read (`/reads`; the
 * marks are in the practice store, so a guest has them too).
 */

import React, { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BookCheck, Bookmark } from 'lucide-react-native';
import { readSet } from '@thekra/practice-core';
import { isSignedIn, openSignIn } from '@/lib/auth/require-sign-in';
import { moreAction, moreItem } from '@/lib/nav/more-menu';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useHubDays } from '@/lib/practice/use-habits-hub';
import { AppHeader } from '@/components/nav/AppHeader';
import { HomeSection } from '@/components/home/HomeSections';
import { space, useStyles, type Theme } from '@/theme';
import { IconButton, PageHeader, Screen } from '@/ui';

const SAVED = moreItem('saved');

const makeStyles = (_t: Theme) => ({
  actions: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
});

function openSaved() {
  const action = moreAction(SAVED, isSignedIn());
  if (action.kind === 'signIn') openSignIn(action.next);
  else router.push(action.href);
}

const openReads = () => router.push('/reads');

export default function DoorsScreen() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { today } = useHubDays();
  const reads = usePracticeStore((s) => s.store.reads);
  const readCount = useMemo(() => readSet({ reads }).size, [reads]);
  return (
    <Screen>
      <AppHeader />
      <PageHeader
        title={t('tabs.doors')}
        action={
          <View style={styles.actions}>
            <IconButton icon={Bookmark} label={t(SAVED.labelKey)} tone="default" bordered onPress={openSaved} />
            <IconButton icon={BookCheck} label={t('reads.page.buttonLabel', { count: readCount })} tone="default" bordered onPress={openReads} />
          </View>
        }
      />
      <HomeSection name="doors" today={today} />
    </Screen>
  );
}
