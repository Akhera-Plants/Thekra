/**
 * «الفرائض» on «ورد اليوم» (owner round 5, F-05 a): opt-in rows for the five prayers, each with «أول وقتها», «في وقتها»
 * and «قضاء» (2026-12; a second tap on the chosen one clears it). Marking a prayer within its time is acknowledged on
 * its chip (FardMarkChip) with a haptic: «نجاح» for «أول وقتها», a light tap for «في وقتها», none for «قضاء». Not a habit: outside the limit of 3, the streak and the reminders
 * (practice-core `fard.ts`). The section title carries «المعينات» (FARD_EVIDENCE, public Quote ids read from the API) and
 * the «⋯» with the switch that hides the section (it is turned on again from «أضف» or the onboarding). No blame words:
 * an empty prayer is just empty. Each prayer carries its icon (row-icons.ts).
 * «أول وقتها» (2026-12-19) answers with the whole row: it lights up for a moment, the prayer's icon rises, a second
 * haptic follows the first, and a verse on hastening (Taha 20:84 or al-Mu'minun 23:61, by Quote id) stays under the
 * row until another prayer is marked. With Reduce Motion on only the verse shows.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { BookOpenText, EyeOff } from 'lucide-react-native';
import {
  FARD_EVIDENCE,
  FARD_LABELS,
  FARD_PRAYERS,
  FARD_STATUSES,
  fardEarlyVerseOf,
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
import { QuoteLine } from '@/components/QuoteLine';
import { radius, space, useStyles, type Theme } from '@/theme';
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
  glow: { position: 'absolute' as const, top: 0, bottom: 0, left: 0, right: 0, borderRadius: radius.control, backgroundColor: t.colors.primarySoft },
  verse: { flexBasis: '100%' as const, paddingBottom: space.xs },
});

const SECOND_PULSE_MS = 180;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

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
  const earlyPrayer = lastTap && marks[lastTap.prayer] === 'early' ? lastTap.prayer : null;
  const verseId = earlyPrayer ? fardEarlyVerseOf(earlyPrayer, today) : null;
  const verses = useEvidence(verseId ? [verseId] : [], locale);
  const verse = verseId ? verses.data?.get(verseId) : undefined;

  function mark(prayer: FardPrayer, status: FardStatus) {
    const next = marks[prayer] === status ? null : status;
    setStore((s) => setFard(s, { date: today, prayer, status: next, today }));
    setLastTap((prev) => (next === null ? null : { prayer, tap: (prev?.tap ?? 0) + 1 }));
    if (next === 'early') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined), SECOND_PULSE_MS);
    }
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
            <FardPrayerName prayer={prayer} name={labels.prayers[prayer]} earlyTap={earlyPrayer === prayer ? lastTap?.tap ?? null : null} />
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
            {earlyPrayer === prayer && verse ? (
              <View style={styles.verse}>
                <QuoteLine quote={verse} />
              </View>
            ) : null}
          </View>
        ))}
      </View>
      <BottomSheet visible={evidenceOpen} title={t('habitsTab.fard.evidence')} onClose={() => setEvidenceOpen(false)}>
        <EvidenceList ids={FARD_EVIDENCE} byId={evidence.data} loading={evidence.isLoading} error={evidence.isError} title="" />
      </BottomSheet>
    </View>
  );
}

/** The prayer's icon and name; on «أول وقتها» the row lights up for a moment and the icon rises (not with Reduce Motion). */
function FardPrayerName({ prayer, name, earlyTap }: { prayer: FardPrayer; name: string; earlyTap: number | null }) {
  const styles = useStyles(makeStyles);
  const progress = useMemo(() => new Animated.Value(1), []);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (earlyTap === null) return;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled || reduced) return;
        setMoving(true);
        progress.setValue(0);
        Animated.timing(progress, { toValue: 1, duration: 900, easing: EASE_OUT, useNativeDriver: true }).start(() => setMoving(false));
      });
    return () => {
      cancelled = true;
    };
  }, [earlyTap, progress]);

  const glowOpacity = progress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.9, 0] });
  const iconScale = progress.interpolate({ inputRange: [0, 0.35, 0.7], outputRange: [1, 1.25, 1], extrapolate: 'clamp' });
  const iconLift = progress.interpolate({ inputRange: [0, 0.35, 0.7], outputRange: [0, -2, 0], extrapolate: 'clamp' });

  return (
    <>
      {moving ? <Animated.View pointerEvents="none" style={[styles.glow, { opacity: glowOpacity }]} /> : null}
      <View style={styles.name}>
        <Animated.View style={{ transform: [{ translateY: iconLift }, { scale: iconScale }] }}>
          <Icon icon={PRAYER_ICONS[prayer]} size={24} tone="link" strokeWidth={1.3} />
        </Animated.View>
        <Text variant="body" weight="medium">
          {name}
        </Text>
      </View>
    </>
  );
}
