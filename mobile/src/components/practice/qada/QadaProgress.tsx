/**
 * The progress and today's log of «قضاء الفوائت» (moved from app/practice/qada.tsx so «فرائضي» shows them too). Kind
 * words only: no failure counts; nothing is said when the member is behind his pace. The day's pace shown is held at
 * what is left (hub-view.ts `cappedPace`), and each prayer has its own counter (owner round 8).
 */

import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FARD_LABELS, FARD_PRAYERS, logQada, qadaLeftByPrayer, qadaProgress, type QadaKey, type QadaPlan } from '@thekra/practice-core';
import { QadaRing } from '@/components/practice/habits/QadaRing';
import { cappedPace } from '@/lib/practice/hub-view';
import { today, usePracticeStore } from '@/lib/practice/practice-store';
import { useShortDate } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles, type Theme } from '@/theme';
import { Button, Card, Section, Text, toast } from '@/ui';

const makeStyles = (t: Theme) => ({
  ring: { alignItems: 'center' as const, gap: space.sm },
  compact: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
  compactText: { flex: 1, minWidth: 0, gap: 2 },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, minHeight: 56, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  rowLast: { borderBottomWidth: 0 },
  name: { flex: 1, minWidth: 0, gap: 2 },
  notice: { gap: space.sm, marginBottom: space.sm },
});

/** The ring and «قضيت n من m», today against the pace, the days left and the finish date. `compact`: a row for «فرائضي». */
export function QadaProgressView({ compact }: { compact?: boolean }) {
  const shortDate = useShortDate();
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const p = qadaProgress(store, today());
  if (!p) return null;
  const pace = cappedPace(p.perDay, p.remaining + p.today);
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
  /** «وزّعها على الصلوات»: opens the plan form, which splits an older total among the prayers. */
  onSplit: () => void;
  /** The section's title and lead (the screen); none in «فرائضي», where the section header says it. */
  title?: string;
  lead?: string;
}

/**
 * One counter per prayer owed (owner round 8): what is left of it, and «قضيت واحدة», which lowers that prayer only (with
 * «تراجع»). A prayer at 0 reads finished, with no button. An older plan's total not yet split shows as its own counter,
 * with an offer to split it among the prayers.
 */
export function QadaTodayLog({ plan, onSplit, title, lead }: IQadaTodayLogProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const d = today();
  const progress = qadaProgress(store, d);
  if (!progress) return null;
  const { left, unassigned } = qadaLeftByPrayer(progress);
  const counters: { key: QadaKey; name: string; left: number }[] = [
    ...FARD_PRAYERS.filter((k) => plan.owed[k] > 0).map((k) => ({ key: k, name: FARD_LABELS[locale].prayers[k], left: left[k] })),
    ...(unassigned > 0 ? [{ key: 'any' as const, name: t('habitsHub.qada.anyPrayer'), left: unassigned }] : []),
  ];
  const add = (k: QadaKey, n: number) => setStore((s) => logQada(s, { date: d, prayer: k, add: n, today: d }));
  const logOne = (k: QadaKey) => {
    add(k, 1);
    toast({ message: t('homeLayout.qada.loggedToast'), actionLabel: t('common.undo'), onAction: () => add(k, -1) });
  };
  return (
    <Section title={title} lead={lead}>
      {unassigned > 0 ? (
        <Card style={styles.notice}>
          <Text>{t('homeLayout.qada.unassignedLead', { n: unassigned })}</Text>
          <Button label={t('homeLayout.qada.split')} variant="outline" size="sm" onPress={onSplit} />
        </Card>
      ) : null}
      <View>
        {counters.map((c, i) => (
          <View key={c.key} style={[styles.row, i === counters.length - 1 && styles.rowLast]}>
            <View style={styles.name}>
              <Text variant="body" weight="medium">
                {c.name}
              </Text>
              {c.left === 0 ? (
                <Text variant="small" tone="link">
                  {t('homeLayout.qada.prayerDone')}
                </Text>
              ) : (
                <Text variant="small" tone="muted">
                  {t('homeLayout.qada.left', { n: c.left })}
                </Text>
              )}
            </View>
            {c.left > 0 ? (
              <Button
                label={t('homeLayout.qada.logOne')}
                accessibilityLabel={t('homeLayout.qada.logOneNamed', { prayer: c.name })}
                variant="outline"
                size="sm"
                onPress={() => logOne(c.key)}
              />
            ) : null}
          </View>
        ))}
      </View>
    </Section>
  );
}
