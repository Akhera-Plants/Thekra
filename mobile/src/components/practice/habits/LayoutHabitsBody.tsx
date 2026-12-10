/**
 * «عاداتي › عاداتي» of the trial layouts (`homeLayout` a and b; owner 2026-12-10). The habits grouped by part of the day
 * («الصباح · النهار · المساء», hub-view `dayPartOf`: each habit's first slot, prayer anchors resolved with the day's
 * prayer times; empty parts left out), each with the current app's row (`HabitRow`: progress, «⋯»), the «رسخت؟» offers,
 * «أضف عادة», then the archive. No «تخفّف» rows (they live in «توبتي») and no periodic acts (their own tab).
 *
 * Two device switches place the helpers the owner compares («حسابي» › «شكل التطبيق للتجربة»):
 * - `strategiesPlace`: 1 a small «استراتيجيات» beside «أضف عادة»; 2 a row in «أدوات تعينك» at the bottom; 3 the card
 *   «فكرة لعاداتك» at the top (one strategy a day, `strategyOfDay`);
 * - `messagesPlace`: 1 the «رسائلي إلى نفسي» entry at the top; 2 a row in «أدوات تعينك»; 3 a button by the page title,
 *   drawn by the habits screen on every tab.
 */

import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Lightbulb, Mail, Plus, Sprout } from 'lucide-react-native';
import {
  archivedPlans,
  graduationReady,
  habitListRows,
  LIMITS,
  prayerLookup,
  selfMessages,
  SELF_MESSAGES_MAX,
  type LocalDate,
  type Plan,
} from '@thekra/practice-core';
import { useMyCircles } from '@/lib/api/circles';
import { usePracticeCatalog } from '@/lib/api/practice';
import { byBand, dayPartOf } from '@/lib/practice/hub-view';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { habitFor } from '@/lib/practice/reminders';
import { strategyOfDay } from '@/lib/practice/strategies';
import { useLimits } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { planTitleOf } from '@/components/practice/hub/HeartCards';
import { space, useStyles, type Theme } from '@/theme';
import { Button, Card, EmptyState, ListRow, SectionDivider, SectionHeader, Text, TextLink } from '@/ui';
import { ArchiveSheet, HabitAddChoiceSheet } from './HabitActions';
import { ArchiveSection, GraduationOffers, HabitRow, SelfMessagesRow } from './HabitsListTab';

const makeStyles = (_t: Theme) => ({
  root: { gap: space['2xl'] },
  section: { gap: space.xs },
  part: { gap: space.xs, paddingTop: space.sm },
  head: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
  headText: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, flexShrink: 0 },
  idea: { gap: space.xs },
});

const openStrategies = () => router.push('/practice/strategies');
const openSelfMessages = () => router.push('/practice/self-messages');

export function LayoutHabitsBody({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const prayerCache = usePracticeStore((s) => s.prefs.prayerCache);
  const prayerCity = usePracticeStore((s) => s.prefs.prayer);
  const strategiesPlace = usePracticeStore((s) => s.prefs.strategiesPlace);
  const messagesPlace = usePracticeStore((s) => s.prefs.messagesPlace);
  const catalog = usePracticeCatalog(locale).data?.habits;
  const limits = useLimits(today);
  const inCircle = (useMyCircles().data?.length ?? 0) > 0;
  const [archiving, setArchiving] = useState<Plan | null>(null);
  const [limitOpen, setLimitOpen] = useState(false);
  const plans = useMemo(() => {
    const habits = catalog ?? [];
    const rows = habitListRows(store, null, { isPeriodicAct: (p) => habitFor(p, habits)?.kind === 'periodic' });
    return rows.flatMap((r) => (r.kind === 'habit' ? [r.plan] : []));
  }, [store, catalog]);
  const parts = useMemo(() => {
    const prayer = prayerLookup(prayerCache, prayerCity)(today);
    return byBand(plans, (plan) => dayPartOf(plan, prayer));
  }, [plans, prayerCache, prayerCity, today]);
  const ready = plans.filter((p) => graduationReady(p, today));
  const archived = archivedPlans(store);
  const title = (p: Plan) => planTitleOf(p, catalog ?? [], locale);
  const sectionTitle = t('habitsHub.habits.title');
  const lead = t('habitsHub.habits.maxLine', { max: LIMITS.sapling, count: limits.sapling.count });

  function add() {
    if (!limits.canAdd('sapling')) setLimitOpen(true);
    else router.push('/practice/add');
  }

  const addButton = plans.length > 0 ? <Button label={t('habitsHub.habits.add')} icon={Plus} size="sm" onPress={add} /> : undefined;
  const showsTools = strategiesPlace === 2 || messagesPlace === 2;

  return (
    <View style={styles.root}>
      {strategiesPlace === 3 ? <StrategyIdea today={today} /> : null}
      {messagesPlace === 1 ? <SelfMessagesRow /> : null}

      <View style={styles.section}>
        {strategiesPlace === 1 ? (
          <View style={styles.head}>
            <View style={styles.headText}>
              <Text variant="title" accessibilityRole="header">
                {sectionTitle}
              </Text>
              <Text variant="small" tone="muted">
                {lead}
              </Text>
            </View>
            <View style={styles.actions}>
              <Button label={t('homeLayout.strategiesButton')} variant="ghost" size="sm" onPress={openStrategies} accessibilityLabel={t('habitsHub.strategies.open')} />
              {addButton}
            </View>
          </View>
        ) : (
          <SectionHeader title={sectionTitle} lead={lead} action={addButton} />
        )}
        <GraduationOffers plans={ready} today={today} title={title} />
        {plans.length === 0 ? (
          <EmptyState icon={Sprout} message={t('habitsHub.habits.empty')} actionLabel={t('habitsHub.habits.add')} onAction={add} />
        ) : (
          parts.map((part) => (
            <View key={part.band} style={styles.part}>
              <Text variant="small" weight="medium" tone="muted" accessibilityRole="header">
                {t(`homeLayout.dayParts.${part.band}`)}
              </Text>
              <View>
                {part.items.map((plan, i) => (
                  <HabitRow
                    key={plan.id}
                    plan={plan}
                    title={title(plan)}
                    today={today}
                    inCircle={inCircle}
                    last={i === part.items.length - 1}
                    onArchive={() => setArchiving(plan)}
                  />
                ))}
              </View>
            </View>
          ))
        )}
      </View>

      {archived.length > 0 ? (
        <>
          <SectionDivider />
          <ArchiveSection plans={archived} today={today} title={title} />
        </>
      ) : null}

      {showsTools ? (
        <>
          <SectionDivider />
          <HelpTools strategies={strategiesPlace === 2} messages={messagesPlace === 2} />
        </>
      ) : null}

      <ArchiveSheet plan={archiving ?? undefined} title={archiving ? title(archiving) : ''} today={today} visible={archiving !== null} onClose={() => setArchiving(null)} />
      <HabitAddChoiceSheet
        visible={limitOpen}
        today={today}
        onClose={() => setLimitOpen(false)}
        onFreed={() => {
          setLimitOpen(false);
          router.push('/practice/add');
        }}
      />
    </View>
  );
}

/** «فكرة لعاداتك» (strategies option 3): today's strategy, its one-line idea, and the way to all of them. */
function StrategyIdea({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const styles = useStyles(makeStyles);
  const strategy = strategyOfDay(today);
  return (
    <Card tone="muted" style={styles.idea}>
      <Text variant="eyebrow">{t('homeLayout.idea.title')}</Text>
      <Text variant="heading">{locale === 'en' ? strategy.titleEn : strategy.titleAr}</Text>
      <Text variant="small" tone="muted">
        {t(`practice.strategies.items.${strategy.key}.idea`)}
      </Text>
      <TextLink label={t('homeLayout.idea.all')} onPress={openStrategies} />
    </Card>
  );
}

/** «أدوات تعينك» (option 2 of either switch): the strategies and / or the messages as rows at the bottom. */
function HelpTools({ strategies, messages }: { strategies: boolean; messages: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const heart = usePracticeStore((s) => s.heart);
  const count = selfMessages(heart).length;
  return (
    <View style={styles.section}>
      <SectionHeader title={t('homeLayout.tools')} />
      <View>
        {strategies ? (
          <ListRow icon={Lightbulb} title={t('habitsHub.strategies.open')} hint={t('habitsHub.strategies.hint')} last={!messages} onPress={openStrategies} />
        ) : null}
        {messages ? (
          <ListRow
            icon={Mail}
            title={t('habitsHub.messages.title')}
            hint={t('habitsHub.messages.entryHint')}
            value={`${count}/${SELF_MESSAGES_MAX}`}
            last
            onPress={openSelfMessages}
          />
        ) : null}
      </View>
    </View>
  );
}
