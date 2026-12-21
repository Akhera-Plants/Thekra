/**
 * The «حين تسجّل عملًا» trial's examples: four habits of the catalog (their titles and reviewed texts), ticked here
 * only, never saved. They answer with the ideas that are on, as «اليوم» does: the check, «دائرة تكتمل مع يومك» and
 * «قمر يكبر مع الشهر» above, «نصّ في فضل العمل» or «ترحيب حين تعود» (the second example) under the last tick, and «هدوء عند تمام اليوم» on the last one.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { addDays, type LocalDate } from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { pick } from '@/lib/practice/catalog-types';
import { safeHijri } from '@/lib/practice/calendar-grid';
import { today as todayFn } from '@/lib/practice/practice-store';
import { useDateNames } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { useLogMomentIdea } from '@/lib/stores/log-moment-store';
import { CheckControl } from '@/components/practice/hub/AgendaRows';
import { Cheer } from '@/components/practice/hub/KnowledgeCards';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Button, Text } from '@/ui';
import { DayShamsa } from './DayShamsa';
import { FruitLine } from './FruitLine';
import { MonthMoon } from './MonthMoon';
import { StillnessOverlay } from './StillnessOverlay';
import { WaslLine } from './WaslLine';

const SAMPLE_COUNT = 4;
/** The example that returns after a gap («ترحيب حين تعود»). */
const RETURN_SAMPLE = 1;
/** The example's last day with a log before the return, and the day before it. */
const RETURN_FROM_DAYS = 4;
/** Complete days of the month on the example's moon before today. */
const SAMPLE_MONTH_DAYS = 6;

const makeStyles = (t: Theme) => ({
  card: { gap: space.xs, padding: space.lg, borderRadius: radius.card, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.card },
  head: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: space['2xl'], paddingBottom: space.sm },
  row: { paddingVertical: space.xs, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  last: { borderBottomWidth: 0 },
  line: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xs, minHeight: 56 },
  settled: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  after: { paddingStart: 52, paddingBottom: space.sm },
  foot: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: space.sm, paddingTop: space.sm },
  footText: { flex: 1, minWidth: 0 },
});

interface Sample {
  key: string;
  title: string;
  evidence: string[];
}

function useSamples(): Sample[] {
  const locale = useUiLocale();
  const habits = usePracticeCatalog(locale).data?.habits;
  return useMemo(
    () =>
      (habits ?? [])
        .filter((h) => h.kind !== 'periodic' && !h.people && h.evidence.length > 0)
        .slice(0, SAMPLE_COUNT)
        .map((h) => ({ key: h.key, title: pick(h, 'title', locale), evidence: h.evidence })),
    [habits, locale],
  );
}

export function LogMomentPreview() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const names = useDateNames();
  const samples = useSamples();
  const isShamsa = useLogMomentIdea('shamsa');
  const isMoon = useLogMomentIdea('moon');
  const isStill = useLogMomentIdea('still');
  const isFruit = useLogMomentIdea('fruit');
  const isWasl = useLogMomentIdea('wasl');
  const [today] = useState<LocalDate>(todayFn);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [lastKey, setLastKey] = useState<string | null>(null);
  const [cheerAt, setCheerAt] = useState<number | null>(null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const isDayDone = samples.length > 0 && done.size === samples.length;
  const hijri = safeHijri(today, 0);
  const returnFrom = addDays(today, -RETURN_FROM_DAYS);
  const returnLogged = useMemo(() => new Set<LocalDate>([addDays(returnFrom, -1), returnFrom]), [returnFrom]);

  const toggle = useCallback(
    (key: string) => {
      const next = new Set(done);
      if (next.has(key)) {
        next.delete(key);
        setDone(next);
        setLastKey(null);
        return;
      }
      next.add(key);
      setDone(next);
      setLastKey(key);
      setCheerAt(Date.now());
      if (next.size === samples.length) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setFinishedAt(Date.now());
      } else {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    },
    [done, samples.length],
  );

  const reset = useCallback(() => {
    setDone(new Set());
    setLastKey(null);
    setCheerAt(null);
  }, []);

  if (samples.length === 0) {
    return (
      <View style={styles.card}>
        <Text variant="small" tone="muted">
          {t('logMoment.sampleEmpty')}
        </Text>
      </View>
    );
  }

  const afterLog = (sample: Sample, index: number) => {
    if (sample.key !== lastKey) return null;
    if (isWasl && index === RETURN_SAMPLE) return <WaslLine today={today} from={returnFrom} logged={returnLogged} />;
    return isFruit ? <FruitLine evidenceIds={sample.evidence} date={today} /> : null;
  };

  return (
    <View style={styles.card}>
      {isShamsa || (isMoon && hijri) ? (
        <View style={styles.head}>
          {isShamsa ? <DayShamsa total={samples.length} done={done.size} /> : null}
          {isMoon && hijri ? <MonthMoon completeDays={SAMPLE_MONTH_DAYS + (isDayDone ? 1 : 0)} month={names.hijriMonth(hijri.month)} /> : null}
        </View>
      ) : null}
      {samples.map((sample, i) => {
        const isDone = done.has(sample.key);
        const after = afterLog(sample, i);
        return (
          <View key={sample.key} style={[styles.row, i === samples.length - 1 && styles.last]}>
            <View style={[styles.line, isDone && styles.settled]}>
              <CheckControl label={sample.title} checked={isDone} disabled={false} onPress={() => toggle(sample.key)} />
              <View style={styles.texts}>
                <Text variant="body" weight="medium" tone={isDone ? 'muted' : 'default'} numberOfLines={2}>
                  {sample.title}
                </Text>
                {i === RETURN_SAMPLE ? (
                  <Text variant="caption" tone="muted">
                    {t('logMoment.sampleReturn')}
                  </Text>
                ) : null}
              </View>
            </View>
            {after ? <View style={styles.after}>{after}</View> : null}
          </View>
        );
      })}
      {isDayDone && !isStill ? (
        <Text variant="body" tone="link">
          {t('practice.celebrate.dayDone')}
        </Text>
      ) : (
        <Cheer at={cheerAt} />
      )}
      <View style={styles.foot}>
        <Text variant="caption" tone="muted" style={styles.footText}>
          {t('logMoment.sampleNote')}
        </Text>
        <Button label={t('logMoment.reset')} onPress={reset} variant="outline" size="sm" />
      </View>
      {isStill ? <StillnessOverlay at={finishedAt} today={today} /> : null}
    </View>
  );
}
