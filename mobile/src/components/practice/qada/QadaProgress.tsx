/**
 * The progress and today's log of «قضاء الفوائت» (moved from app/practice/qada.tsx so the trial «فرائضي» shows them
 * too). Kind words only: no failure counts; nothing is said when the member is behind his pace.
 * Trial layouts: the day's pace shown is held at what is left (hub-view.ts `cappedPace`), and each − / + shows a toast
 * with «تراجع».
 */

import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react-native';
import { FARD_LABELS, logQada, qadaCountOn, qadaProgress, QADA_KEYS, type QadaKey, type QadaPlan } from '@thekra/practice-core';
import { QadaRing } from '@/components/practice/habits/QadaRing';
import { cappedPace } from '@/lib/practice/hub-view';
import { today, usePracticeStore } from '@/lib/practice/practice-store';
import { useShortDate } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles, type Theme } from '@/theme';
import { IconButton, Section, Text, toast } from '@/ui';

const makeStyles = (t: Theme) => ({
  ring: { alignItems: 'center' as const, gap: space.sm },
  compact: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
  compactText: { flex: 1, minWidth: 0, gap: 2 },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, minHeight: 56, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  rowLast: { borderBottomWidth: 0 },
  name: { flex: 1, minWidth: 0 },
  count: { minWidth: 32, textAlign: 'center' as const, fontVariant: ['tabular-nums' as const] },
});

/** The ring and «قضيت n من m», today against the pace, the days left and the finish date. `compact`: a row for «فرائضي». */
export function QadaProgressView({ compact }: { compact?: boolean }) {
  const shortDate = useShortDate();
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const trial = usePracticeStore((s) => s.prefs.homeLayout !== 'current');
  const p = qadaProgress(store, today());
  if (!p) return null;
  const pace = trial ? cappedPace(p.perDay, p.remaining + p.today) : p.perDay;
  const detail =
    p.remaining === 0
      ? t('habitsHub.qada.finished')
      : `${t('habitsHub.qada.todayLine', { done: p.today, pace })} · ${t('habitsHub.qada.daysLeft', { count: p.daysLeft })}${p.finishOn ? ` · ${t('habitsHub.qada.finishOn', { date: shortDate(p.finishOn) })}` : ''}`;
  const onPace = p.remaining > 0 && p.doneTotal >= p.expectedByToday;
  const ringLabel = t('habitsHub.qada.ringLabel', { done: p.doneTotal, owed: p.owedTotal });
  if (compact) {
    return (
      <View style={styles.compact}>
        <QadaRing done={p.doneTotal} owed={p.owedTotal} size={64} label={ringLabel} />
        <View style={styles.compactText}>
          <Text variant="body" weight="medium">
            {t('habitsHub.qada.doneOf', { done: p.doneTotal, owed: p.owedTotal })}
          </Text>
          <Text variant="small" tone="muted">
            {detail}
          </Text>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.ring}>
      <QadaRing done={p.doneTotal} owed={p.owedTotal} size={148} label={ringLabel} />
      <Text variant="heading" align="center">
        {t('habitsHub.qada.doneOf', { done: p.doneTotal, owed: p.owedTotal })}
      </Text>
      <Text variant="small" tone="muted" align="center">
        {detail}
      </Text>
      {onPace ? (
        <Text variant="small" tone="link" align="center">
          {t('habitsHub.qada.onPace')}
        </Text>
      ) : null}
    </View>
  );
}

interface IQadaTodayLogProps {
  plan: QadaPlan;
  /** The section's title and lead (the screen); none in «فرائضي», where the section header says it. */
  title?: string;
  lead?: string;
}

/** Today's make-ups: a row per prayer owed (or one «total» row), each with − and +. */
export function QadaTodayLog({ plan, title, lead }: IQadaTodayLogProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const trial = usePracticeStore((s) => s.prefs.homeLayout !== 'current');
  const d = today();
  const keys: QadaKey[] = QADA_KEYS.filter((k) => plan.owed[k] > 0);
  const label = (k: QadaKey) => (k === 'any' ? t('habitsHub.qada.anyPrayer') : FARD_LABELS[locale].prayers[k]);
  const add = (k: QadaKey, n: number) => setStore((s) => logQada(s, { date: d, prayer: k, add: n, today: d }));
  const change = (k: QadaKey, n: 1 | -1) => {
    add(k, n);
    if (!trial) return;
    toast({
      message: t(n > 0 ? 'homeLayout.qada.loggedToast' : 'homeLayout.qada.removedToast', { prayer: label(k) }),
      actionLabel: t('common.undo'),
      onAction: () => add(k, -n),
    });
  };
  return (
    <Section title={title} lead={lead}>
      <View>
        {keys.map((k, i) => {
          const count = qadaCountOn(store, d, k);
          return (
            <View key={k} style={[styles.row, i === keys.length - 1 && styles.rowLast]}>
              <Text variant="body" style={styles.name}>
                {label(k)}
              </Text>
              <IconButton icon={Minus} label={t('habitsHub.qada.less', { prayer: label(k) })} onPress={() => change(k, -1)} disabled={count === 0} bordered />
              <Text variant="heading" style={styles.count}>
                {String(count)}
              </Text>
              <IconButton icon={Plus} label={t('habitsHub.qada.more', { prayer: label(k) })} onPress={() => change(k, 1)} bordered />
            </View>
          );
        })}
      </View>
    </Section>
  );
}
