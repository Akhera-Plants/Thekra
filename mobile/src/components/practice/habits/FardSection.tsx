/**
 * «الفرائض» on «ورد اليوم» (owner round 5, F-05 a): opt-in rows for the five prayers, each with «أول وقتها», «في وقتها»
 * and «قضاء» (2026-12; a second tap on the chosen one clears it). Marking a prayer within its time is acknowledged on
 * its chip (FardMarkChip) with a haptic: «نجاح» for «أول وقتها», a light tap for «في وقتها», none for «قضاء». Not a habit: outside the limit of 3, the streak and the reminders
 * (practice-core `fard.ts`). The section title carries «المعينات» (FARD_EVIDENCE, public Quote ids read from the API) and
 * the «⋯» with the switch that hides the section (it is turned on again from «أضف» or the onboarding). No blame words:
 * an empty prayer is just empty. Each prayer carries its icon (row-icons.ts).
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { BookOpenText, EyeOff } from 'lucide-react-native';
import {
  FARD_EVIDENCE,
  FARD_LABELS,
  FARD_PRAYERS,
  FARD_STATUSES,
  fardOn,
  setFard,
  setFardTracking,
  type FardPrayer,
  type FardStatus,
  type LocalDate,
} from '@thekra/practice-core';
import { useEvidence } from '@/lib/api/practice';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { PRAYER_ICONS } from '@/lib/practice/row-icons';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { EvidenceList } from '@/components/practice/EvidenceList';
import { space, useStyles, type Theme } from '@/theme';
import { ActionMenu, BottomSheet, Icon, IconButton, SectionHeader, Text, toast } from '@/ui';
import { FardMarkChip } from './FardMarkChip';

const makeStyles = (t: Theme) => ({
  root: { gap: space.xs },
  actions: { flexDirection: 'row' as const, alignItems: 'center' as const },
  row: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    columnGap: space.sm,
    rowGap: space.xs,
    minHeight: 56,
    paddingVertical: space.xs,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  last: { borderBottomWidth: 0 },
  name: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, flexGrow: 1 },
  chips: { flexDirection: 'row' as const, gap: space.xs },
});

export function FardSection({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const evidence = useEvidence(evidenceOpen ? FARD_EVIDENCE : [], locale);
  const labels = FARD_LABELS[locale];
  const marks = fardOn(store, today);
  // The prayer whose chip was just tapped, with a tap count: only that chip plays its moment, once per tap.
  const [lastTap, setLastTap] = useState<{ prayer: FardPrayer; tap: number } | null>(null);

  function mark(prayer: FardPrayer, status: FardStatus) {
    const next = marks[prayer] === status ? null : status;
    setStore((s) => setFard(s, { date: today, prayer, status: next, today }));
    setLastTap((prev) => (next === null ? null : { prayer, tap: (prev?.tap ?? 0) + 1 }));
    if (next === 'early') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    else if (next === 'onTime') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  }

  return (
    <View style={styles.root}>
      <SectionHeader
        title={labels.title}
        action={
          <View style={styles.actions}>
            <IconButton icon={BookOpenText} label={t('habitsTab.fard.evidence')} tone="link" onPress={() => setEvidenceOpen(true)} />
            <ActionMenu
              items={[
                {
                  label: t('habitsTab.fard.off'),
                  icon: EyeOff,
                  hint: t('habitsTab.fard.offHint'),
                  onPress: () => {
                    setStore((s) => setFardTracking(s, false));
                    toast(t('habitsTab.fard.offToast'));
                  },
                },
              ]}
            />
          </View>
        }
      />
      <View>
        {FARD_PRAYERS.map((prayer, i) => (
          <View key={prayer} style={[styles.row, i === FARD_PRAYERS.length - 1 && styles.last]}>
            <View style={styles.name}>
              <Icon icon={PRAYER_ICONS[prayer]} size={24} tone="link" strokeWidth={1.3} />
              <Text variant="body" weight="medium">
                {labels.prayers[prayer]}
              </Text>
            </View>
            <View style={styles.chips} accessibilityLabel={labels.prayers[prayer]}>
              {FARD_STATUSES.map((status) => (
                <FardMarkChip
                  key={status}
                  status={status}
                  label={t(`habitsTab.fard.${status}`)}
                  selected={marks[prayer] === status}
                  celebrateTap={lastTap?.prayer === prayer ? lastTap.tap : null}
                  onPress={(chosen) => mark(prayer, chosen)}
                />
              ))}
            </View>
          </View>
        ))}
      </View>
      <BottomSheet visible={evidenceOpen} title={t('habitsTab.fard.evidence')} onClose={() => setEvidenceOpen(false)}>
        <EvidenceList ids={FARD_EVIDENCE} byId={evidence.data} loading={evidence.isLoading} error={evidence.isError} title="" />
      </BottomSheet>
    </View>
  );
}
