/**
 * The member's own messages where he chose to see them again (beta notes 2026-12; web parity `DayMessageCard` and
 * `MomentMessages`): one quiet card, the text only (never the habit), never a notification. Device-local heart data.
 * - `DayMessageCard` on «الكل»: on a hard day one chosen for «اليوم الصعب», else after a missed day one chosen for
 *   «التعثّر» (practice-core `dayMessage`).
 * - `MomentMessages` in «لحظة مجاهدة»: those chosen for the moment, one at a time with «رسالة أخرى», and «أضف رسالة».
 */

import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react-native';
import { dayMessage, SELF_MESSAGES_MAX, selfMessagesFor, type LocalDate } from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { habitFor } from '@/lib/practice/reminders';
import { usePlanDays } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles } from '@/theme';
import { Button, Card, Section, Text } from '@/ui';

const makeStyles = () => ({
  card: { gap: space.xs },
  foot: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: space.md },
});

const openSelfMessages = () => router.push('/practice/self-messages');

export function DayMessageCard({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const heart = usePracticeStore((s) => s.heart);
  const store = usePracticeStore((s) => s.store);
  const habits = usePracticeCatalog(locale).data?.habits;
  const planDays = usePlanDays();
  const shown = useMemo(
    () => dayMessage(heart, store, today, { ...planDays, isPeriodicAct: (p) => habitFor(p, habits ?? [])?.kind === 'periodic' }),
    [heart, store, today, planDays, habits],
  );
  if (!shown) return null;
  return (
    <Card style={styles.card}>
      <Text variant="small" tone="muted" accessibilityRole="header">
        {t(`habitsHub.messages.dayCard.${shown.moment}`)}
      </Text>
      <Text variant="body">{shown.message.text}</Text>
    </Card>
  );
}

export function MomentMessages() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const heart = usePracticeStore((s) => s.heart);
  const [index, setIndex] = useState(0);
  const list = selfMessagesFor(heart, 'moment');
  const at = list.length > 0 ? index % list.length : 0;
  const shown = list[at];
  const canAdd = (heart.messages?.length ?? 0) < SELF_MESSAGES_MAX;
  return (
    <Section
      title={t('habitsHub.messages.title')}
      action={canAdd ? <Button label={t('habitsHub.messages.add')} icon={Plus} variant="ghost" size="sm" onPress={openSelfMessages} /> : undefined}
    >
      {shown ? (
        <Card style={styles.card}>
          <Text variant="body" accessibilityLiveRegion="polite">
            {shown.text}
          </Text>
          {list.length > 1 ? (
            <View style={styles.foot}>
              <Text variant="caption" tone="muted">
                {t('habitsHub.messages.count', { count: at + 1, max: list.length })}
              </Text>
              <Button label={t('habitsHub.messages.next')} variant="ghost" size="sm" onPress={() => setIndex(at + 1)} />
            </View>
          ) : null}
        </Card>
      ) : (
        <Text variant="small" tone="muted">
          {t('habitsHub.messages.momentEmpty')}
        </Text>
      )}
    </Section>
  );
}
