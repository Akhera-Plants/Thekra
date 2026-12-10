/**
 * Two bodies of «عاداتي» in the trial layouts (`homeLayout` a and b; docs/research/ui-alternatives/directions/t1.html
 * and t2.html). «عاداتي» is `LayoutHabitsBody`, «الأعمال الدورية» is `PeriodicTab` and «السجل» is `RecordTab`, as is.
 * Each one reuses the current app's parts:
 * - «فرائضي»: «الفرائض» with «قضاء الفوائت» (`FardGroup` of «اليوم»), then «أوقات الصلاة»;
 * - «توبتي»: the «تخفّف» rows exactly as «العادات» draws them (covered, a tap asks the device lock first,
 *   `useProgramReveal`) with a quiet «ابدأ برنامجًا آخر», or the start button. Both open the sins list (`/sins`), the
 *   same list «الأبواب › تخفَّف من ذنب» opens (owner 2026-12-10). No sin name shows here before the unlock.
 */

import React, { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react-native';
import { habitListRows, type LocalDate } from '@thekra/practice-core';
import { cityLabel } from '@/lib/practice/city-name';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useProgramReveal } from '@/lib/practice/use-program-reveal';
import { space, useStyles, type Theme } from '@/theme';
import { Button, ListRow, SectionHeader, Text, TextLink } from '@/ui';
import { LightenRow } from './HabitsListTab';
import { FardGroup } from './TodayTab';

const makeStyles = (_t: Theme) => ({
  root: { gap: space['2xl'] },
  section: { gap: space.md },
});

export function PrayersTab({ today }: { today: LocalDate }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles(makeStyles);
  const city = usePracticeStore((s) => s.prefs.prayer?.city ?? null);
  const cityValue = city ? cityLabel(city, i18n.language === 'en' ? 'en' : 'ar') : t('prayerTimes.notSet');
  return (
    <View style={styles.root}>
      <FardGroup today={today} />
      <ListRow icon={Clock} title={t('more.items.prayer-times')} value={cityValue} chevron last onPress={() => router.push('/practice/prayer-times')} />
    </View>
  );
}

const openSins = () => router.push('/sins');

export function TawbaTab() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const reveal = useProgramReveal();
  const rows = useMemo(
    () =>
      habitListRows(store, store.programs.length > 0 ? store.programs : null, {
        hasPrograms: reveal.hasPrograms,
        ...(reveal.noCode ? { covered: false } : {}),
      }).filter((r) => r.kind === 'lighten'),
    [store, reveal.hasPrograms, reveal.noCode],
  );

  if (rows.length === 0) {
    return (
      <View style={styles.section}>
        <SectionHeader title={t('homeLayout.habitsTabs.tawba')} lead={t('homeLayout.tawba.lead')} />
        <Button label={t('sinProgram.start')} onPress={openSins} arrow />
      </View>
    );
  }
  return (
    <View style={styles.section}>
      <SectionHeader title={t('homeLayout.habitsTabs.tawba')} action={<TextLink label={t('homeLayout.tawba.more')} onPress={openSins} />} />
      <View>
        {rows.map((r, i) =>
          r.kind === 'lighten' ? (
            <LightenRow
              key={r.program?.sinSlug ?? `locked-${i}`}
              covered={r.covered}
              program={r.program}
              last={i === rows.length - 1}
              onOpen={() => void reveal.openProgram()}
            />
          ) : null,
        )}
      </View>
      {rows.some((r) => r.kind === 'lighten' && r.covered) ? (
        <Text variant="small" tone="muted">
          {t('homeLayout.tawba.covered')}
        </Text>
      ) : null}
    </View>
  );
}
