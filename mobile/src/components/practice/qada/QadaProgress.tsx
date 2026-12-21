/**
 * The progress and today's log of «قضاء الفوائت» (moved from app/practice/qada.tsx so «فرائضي» shows them too). Kind
 * words only: no failure counts; nothing is said when the member is behind his pace. The day's pace shown is held at
 * what is left (hub-view.ts `cappedPace`), and each prayer has its own counter (owner round 8).
 */

import React, { useState } from 'react';
import { CalendarCheck } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FARD_LABELS, FARD_PRAYERS, logQada, qadaLeftByPrayer, qadaProgress, type QadaKey, type QadaPlan } from '@thekra/practice-core';
import { QadaRing } from '@/components/practice/habits/QadaRing';
import { cappedPace } from '@/lib/practice/hub-view';
import { today, usePracticeStore } from '@/lib/practice/practice-store';
import { useShortDate } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles, type Theme } from '@/theme';
import { BottomSheet, Button, Section, Text, toast } from '@/ui';

const makeStyles = (t: Theme) => ({
  ring: { alignItems: 'center' as const, gap: space.sm },
  compact: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
  compactText: { flex: 1, minWidth: 0, gap: 2 },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, minHeight: 56, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  rowLast: { borderBottomWidth: 0 },
  name: { flex: 1, minWidth: 0, gap: 2 },
  choices: { gap: space.sm },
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
      : `${t('homeLayout.qada.left', { n: p.remaining })} · ${t('habitsHub.qada.todayLine', { done: p.today, pace })} · ${t('habitsHub.qada.daysLeft', { count: p.daysLeft })}${p.finishOn ? ` · ${t('habitsHub.qada.finishOn', { date: shortDate(p.finishOn) })}` : ''}`;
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

/** One counter per prayer owed (owner round 8): what is left of it, or «أتممت قضاءها» at 0. Logging is «سجّل صلاة قضيتها». */
export function QadaTodayLog({ plan, title, lead }: IQadaTodayLogProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const progress = qadaProgress(store, today());
  if (!progress) return null;
  const { left } = qadaLeftByPrayer(progress);
  const counters = FARD_PRAYERS.filter((k) => plan.owed[k] > 0);
  if (counters.length === 0) return null;
  return (
    <Section title={title} lead={lead}>
      <View>
        {counters.map((k, i) => (
          <View key={k} style={[styles.row, i === counters.length - 1 && styles.rowLast]}>
            <Text variant="body" style={styles.name}>
              {FARD_LABELS[locale].prayers[k]}
            </Text>
            <Text variant="small" tone={left[k] === 0 ? 'link' : 'muted'}>
              {left[k] === 0 ? t('homeLayout.qada.prayerDone') : t('homeLayout.qada.left', { n: left[k] })}
            </Text>
          </View>
        ))}
      </View>
    </Section>
  );
}

/**
 * «سجّل صلاة قضيتها» (owner round 8, beside «عدّل»): one tap when one prayer is left to log, else a sheet asks which
 * (an older plan's total not yet split is the choice «دون تحديد الصلاة»). It lowers that prayer's counter, with «تراجع».
 */
export function QadaLogButton() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const [isPicking, setIsPicking] = useState(false);
  const d = today();
  const progress = qadaProgress(store, d);
  if (!progress || progress.remaining === 0) return null;
  const { left, unassigned } = qadaLeftByPrayer(progress);
  const choices: { key: QadaKey; name: string; left: number }[] = [
    ...FARD_PRAYERS.filter((k) => left[k] > 0).map((k) => ({ key: k, name: FARD_LABELS[locale].prayers[k], left: left[k] })),
    ...(unassigned > 0 ? [{ key: 'any' as const, name: t('habitsHub.qada.anyPrayer'), left: unassigned }] : []),
  ];
  const add = (k: QadaKey, n: number) => setStore((s) => logQada(s, { date: d, prayer: k, add: n, today: d }));
  const logOne = (k: QadaKey) => {
    add(k, 1);
    setIsPicking(false);
    toast({ message: t('homeLayout.qada.loggedToast'), actionLabel: t('common.undo'), onAction: () => add(k, -1) });
  };
  return (
    <>
      <Button
        label={t('homeLayout.qada.logOne')}
        icon={CalendarCheck}
        variant="outline"
        size="sm"
        onPress={() => (choices.length === 1 ? logOne(choices[0]!.key) : setIsPicking(true))}
      />
      {isPicking ? (
        <BottomSheet visible title={t('homeLayout.qada.logOne')} onClose={() => setIsPicking(false)}>
          <View style={styles.choices}>
            <Text tone="muted">{t('homeLayout.qada.pickLead')}</Text>
            {choices.map((c) => (
              <Button key={c.key} label={`${c.name} · ${t('homeLayout.qada.left', { n: c.left })}`} variant="outline" onPress={() => logOne(c.key)} />
            ))}
          </View>
        </BottomSheet>
      ) : null}
    </>
  );
}
