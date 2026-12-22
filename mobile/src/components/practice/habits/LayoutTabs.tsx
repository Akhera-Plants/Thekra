/**
 * Two tabs of «عاداتي» (docs/research/ui-alternatives/directions/t2.html); «الكل» is `TodayTab`, «عاداتي» is
 * `HabitsListTab`, «الأعمال الدورية» is `PeriodicTab` and «السجل» is `RecordTab`. Each one reuses their parts:
 * - «فرائضي» (owner round 8, R6/R8: four sections of one shape, each title with its one action opposite it, ordered
 *   by weight and use; on a day of a legal bar its message stands in their place, ShariExcuse.tsx): «الفرائض» (`FardGroup` of «الكل»), then «قضاء الصلوات» and «قضاء الصيام» (QadaSections.tsx). «فرائض
 *   دورية» (صلاة الجمعة) left this tab (owner, after round 8): an added one stays in «الأعمال الدورية». «أوقات الصلاة» is not shown for now (owner 2026-12-11; its screen stays);
 * - «توباتي»: the «تخفّف» rows (`LightenRow`) (covered, a tap asks the device lock first,
 *   `useProgramReveal`) with a quiet «ابدأ برنامجًا آخر», or the start button (a fresh-start mark before its label).
 *   Both open the sins list (`/sins`), the same list «الأبواب › تخفَّف من ذنب» opens (owner 2026-12-10). No sin name
 *   shows here before the unlock.
 */

import React, { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react-native';
import { dayStateOn, habitListRows, type LocalDate } from '@thekra/practice-core';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useProgramReveal } from '@/lib/practice/use-program-reveal';
import { useSinScreenShield } from '@/lib/practice/use-sin-screen-shield';
import { SinCaptureNote } from '@/components/practice/sin/SinCapture';
import { space, useStyles, type Theme } from '@/theme';
import { Button, SectionHeader, Text, TextLink } from '@/ui';
import { LightenRow } from './HabitsListTab';
import { GuestPrayersLine } from './GuestSignInReminder';
import { FastingQadaSection, PrayerQadaSection } from './QadaSections';
import { GenderQuestion, ShariExcuse } from './ShariExcuse';
import { FardGroup } from './TodayTab';

const makeStyles = (_t: Theme) => ({
  root: { gap: space['2xl'] },
  section: { gap: space.md },
});

export function PrayersTab({ today }: { today: LocalDate }) {
  const styles = useStyles(makeStyles);
  const isShariDay = usePracticeStore((s) => dayStateOn(s.store, today).state === 'shari');
  return (
    <View style={styles.root}>
      <GuestPrayersLine />
      <GenderQuestion />
      {isShariDay ? (
        <ShariExcuse today={today} />
      ) : (
        <View style={styles.section}>
          <FardGroup today={today} showQada={false} />
          <ShariExcuse today={today} />
        </View>
      )}
      <PrayerQadaSection />
      <FastingQadaSection />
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
  const showsSinName = rows.some((r) => r.kind === 'lighten' && !r.covered && r.program !== null);
  useSinScreenShield(showsSinName);

  if (rows.length === 0) {
    return (
      <View style={styles.section}>
        <SectionHeader title={t('homeLayout.habitsTabs.tawba')} lead={t('homeLayout.tawba.lead')} />
        <Button label={t('sinProgram.start')} icon={Sparkles} onPress={openSins} />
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
      {showsSinName ? <SinCaptureNote /> : null}
    </View>
  );
}
