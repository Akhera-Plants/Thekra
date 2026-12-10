/**
 * The home of the trial layouts («المزيد» › «شكل التطبيق للتجربة»; docs/research/ui-alternatives/directions/t1.html
 * and t2.html). Both show the text of the day («تذكرة مختارة»), then the day, then «في لحظات مثل هذه»; the reading
 * lists moved to «الأبواب». The day:
 * - a «الرئيسية هي يومك»: «يومك» right on the page: the five prayers (when tracked), «ورد اليوم» with its quick log,
 *   and «إدارة عاداتي»;
 * - b «زرّ سجّل يومك»: a slim bar at the top, under the app header and above «تذكرة مختارة» (owner 2026-12-10): where
 *   the day stands and a small «سجّل يومك» opposite it, which opens a sheet with the same quick log.
 * A guest sees a sign-in row in place of the day. Every part is the current home's or «عاداتي»'s own component.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ListChecks, LogIn, Settings2 } from 'lucide-react-native';
import { dayCompletion, fardEnabled, fardOn, FARD_PRAYERS, type LocalDate } from '@thekra/practice-core';
import { openSignIn } from '@/lib/auth/require-sign-in';
import type { HomeLayout } from '@/lib/practice/prefs';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { usePlanDays } from '@/lib/practice/use-habits-hub';
import { useAuthStore } from '@/lib/stores/auth-store';
import { HomeSection } from '@/components/home/HomeSections';
import { FardSection } from '@/components/practice/habits/FardSection';
import { space, useStyles, type Theme } from '@/theme';
import { BottomSheet, Button, ButtonPair, ListRow, SectionDivider, SectionHeader, Text } from '@/ui';

const makeStyles = (t: Theme) => ({
  day: { gap: space.lg },
  bar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.md,
    paddingBottom: space.md,
    marginBottom: space.md,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  barText: { flex: 1 },
});

const openHabits = () => router.push('/habits');
const signIn = () => openSignIn('/');

export function LayoutHome({ layout, today }: { layout: Exclude<HomeLayout, 'current'>; today: LocalDate }) {
  const { t } = useTranslation();
  const member = useAuthStore((s) => s.user !== null);
  const middle = !member ? (
    <ListRow icon={LogIn} title={t('homeLayout.signIn')} hint={t('homeLayout.signInHint')} onPress={signIn} last />
  ) : layout === 'a' ? (
    <DayInline today={today} />
  ) : null;
  return (
    <>
      {member && layout === 'b' ? <DayBar today={today} /> : null}
      <HomeSection name="featured" today={today} />
      {middle ? (
        <>
          <SectionDivider />
          {middle}
        </>
      ) : null}
      <HomeSection name="moments" today={today} before={<SectionDivider />} />
    </>
  );
}

/** The prayers (when tracked) and «ورد اليوم», as the sheet and the page show them. */
function DayLog({ today }: { today: LocalDate }) {
  const tracksPrayers = usePracticeStore((s) => fardEnabled(s.store));
  return (
    <>
      {tracksPrayers ? <FardSection today={today} /> : null}
      <HomeSection name="wird" today={today} />
    </>
  );
}

/** Layout a: «يومك» on the page. */
function DayInline({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.day}>
      <SectionHeader title={t('homeLayout.day.title')} />
      <DayLog today={today} />
      <ListRow icon={Settings2} title={t('homeLayout.day.manage')} onPress={openHabits} last />
    </View>
  );
}

/** Layout b: the top bar, where the day stands and «سجّل يومك» opposite it. */
function DayBar({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const planDays = usePlanDays();
  const [open, setOpen] = useState(false);
  // A row inside the sheet can open another screen; the sheet must not stay over it.
  useFocusEffect(useCallback(() => () => setOpen(false), []));
  const { asked } = useMemo(() => dayCompletion(store, today, planDays), [store, today, planDays]);
  const tracksPrayers = fardEnabled(store);
  const marks = fardOn(store, today);
  const parts = [
    tracksPrayers ? t('homeLayout.summary.prayers', { done: FARD_PRAYERS.filter((p) => marks[p] !== null).length, total: FARD_PRAYERS.length }) : null,
    asked.length > 0 ? t('homeLayout.summary.habits', { done: asked.filter((p) => (p.log[today] ?? 0) > 0).length, total: asked.length }) : null,
  ].filter(Boolean);
  const hasLog = tracksPrayers || store.plans.length > 0;
  const handleOpen = useCallback(() => setOpen(true), []);
  const handleClose = useCallback(() => setOpen(false), []);
  const handleHabits = useCallback(() => {
    setOpen(false);
    openHabits();
  }, []);

  return (
    <View style={styles.bar}>
      <Text variant="small" tone="muted" style={styles.barText} numberOfLines={2}>
        {parts.length > 0 ? parts.join(' · ') : t('homeLayout.summary.empty')}
      </Text>
      <Button label={t('homeLayout.logDay')} icon={ListChecks} size="sm" onPress={handleOpen} />
      <BottomSheet
        visible={open}
        title={t('homeLayout.logDay')}
        onClose={handleClose}
        footer={
          <ButtonPair
            size="lg"
            primary={{ label: t('common.done'), onPress: handleClose }}
            secondary={{ label: t('homeLayout.openHabits'), variant: 'ghost', onPress: handleHabits }}
          />
        }
      >
        {hasLog ? (
          <DayLog today={today} />
        ) : (
          <Text variant="body" tone="muted">
            {t('homeLayout.sheetEmpty')}
          </Text>
        )}
      </BottomSheet>
    </View>
  );
}
