/**
 * The sections the app draws from the home page's set (practice-core `home.ts` keys), each a self-contained block that
 * hides itself when it has nothing to show:
 * - «ورد اليوم»: the day's progress, a circle for each habit not yet logged (it logs right here, with «تراجع» in the
 *   toast; O-03), and «افتح ورد اليوم» (the sheet of «سجّل يومك» on the home, LayoutHome.tsx);
 * - «أبواب الخير» (round 6, C-06: the reference's drawings and the website's action colours, `HomeDoors`; on
 *   «الأبواب»);
 * - «في لحظات مثل هذه» (round 6, C-09: our list from `GET /v1/home-moments`, the same for every user; hidden when
 *   empty) and «تذكرة مختارة» (on the home).
 */

import React, { useMemo } from 'react';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Check, Heart, MessageCircle, Pause, Sparkles, Sun, type LucideIcon } from 'lucide-react-native';
import {
  activePrograms,
  correctLog,
  dayCompletion,
  HOME_SECTIONS,
  logForDay,
  updatePlan,
  type HabitItem,
  type HomeSectionKey,
  type LocalDate,
} from '@thekra/practice-core';
import { useHomeMoments, type HomeMomentDto } from '@/lib/api/home-moments';
import { usePracticeCatalog } from '@/lib/api/practice';
import { useReminderOfTheDay } from '@/lib/api/quotes';
import { setMomentSource, today as todayFn, usePracticeStore } from '@/lib/practice/practice-store';
import { useAuthStore } from '@/lib/stores/auth-store';
import { habitFor } from '@/lib/practice/reminders';
import { isSilentAct } from '@/lib/practice/reminder-interval';
import { useAgendaRows, useDayAgenda, usePlanDays } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { FeaturedReminder } from '@/components/home/FeaturedReminder';
import { HomeDoors } from '@/components/home/HomeDoors';
import { HabitRow } from '@/components/practice/hub/AgendaRows';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Button, Icon, ListRow, Section, SectionHeader, Text, toast } from '@/ui';

const makeStyles = (t: Theme) => ({
  section: { gap: space.md },
  progress: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: t.colors.muted,
    overflow: 'hidden' as const,
    flexDirection: 'row' as const,
  },
  progressFill: { height: 8, borderRadius: radius.full, backgroundColor: t.colors.primary },
});

/** The API's icon keys (home-moments.yaml) on lucide glyphs; an unknown key gets a neutral one. */
const MOMENT_ICONS: Record<string, LucideIcon> = { pause: Pause, sun: Sun, 'message-circle': MessageCircle, heart: Heart };

/** The title of a section, shared with the web (practice-core `HOME_SECTIONS`). */
export function useSectionTitle(key: HomeSectionKey): string {
  const locale = useUiLocale();
  const info = HOME_SECTIONS.find((s) => s.key === key);
  return info ? info[locale] : key;
}

/** The home sections the app draws (the website's «المصادر», «شعبة الأسبوع» and «مناسبة قريبة» are not among them). */
type AppHomeSection = Extract<HomeSectionKey, 'wird' | 'doors' | 'moments' | 'featured'>;

/**
 * One home section by key. `before` (the flower divider) is drawn only when the section has something to show, so a
 * section that hides itself never leaves two dividers in a row.
 */
export function HomeSection({ name, today, before }: { name: AppHomeSection; today: LocalDate; before?: React.ReactNode }) {
  switch (name) {
    case 'wird':
      return <WirdSection today={today} before={before} />;
    case 'doors':
      return <DoorsSection before={before} />;
    case 'moments':
      return <MomentsSection before={before} />;
    case 'featured':
      return <FeaturedSection before={before} />;
  }
}

type Before = { before?: React.ReactNode };

// ── «ورد اليوم» ─────────────────────────────────────────────────────────────────────────────────────────────

function WirdSection({ today, before }: { today: LocalDate } & Before) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const habits = usePracticeCatalog(locale).data?.habits;
  const planDays = usePlanDays();
  const items = useDayAgenda(today);
  const rows = useAgendaRows(items, today, today);
  const mutedActs = usePracticeStore((s) => s.prefs.mutedActs);
  const asked = useMemo(
    () => dayCompletion(store, today, planDays).asked.filter((p) => !isSilentAct(p, mutedActs)),
    [store, today, planDays, mutedActs],
  );
  const done = asked.filter((p) => (p.log[today] ?? 0) > 0).length;
  // The habits not logged yet (periodic acts stay in «عاداتي»): each one logs right here. An act saved «بلا تذكير» is
  // never due (reminder-interval.ts).
  const open = rows.filter((r): r is Extract<typeof r, { kind: 'habit' }> => {
    if (r.kind !== 'habit' || r.item.complete) return false;
    const plan = store.plans.find((p) => p.id === r.item.planId)!;
    return habitFor(plan, habits ?? [])?.kind !== 'periodic' && !isSilentAct(plan, mutedActs);
  });
  const title = useSectionTitle('wird');

  function log(item: HabitItem) {
    const before = item.done;
    const amount = item.missedYesterday && item.done === 0 && item.minimum ? item.minimum : item.remaining;
    setStore((s) => updatePlan(s, item.planId, (p) => logForDay(p, today, amount, todayFn())));
    toast({
      message: t('practice.plan.logged'),
      actionLabel: t('practice.plan.undo'),
      onAction: () => setStore((s) => updatePlan(s, item.planId, (p) => correctLog(p, today, before))),
    });
  }

  if (store.plans.length === 0) return null;
  const share = asked.length > 0 ? done / asked.length : 0;
  return (
    <>
      {before}
      <View style={styles.section}>
        <SectionHeader
          title={title}
          lead={asked.length > 0 ? t('homeSections.wird.progress', { done, total: asked.length }) : t('homeSections.wird.restDay')}
          action={
            <Button label={t('homeSections.wird.open')} variant="outline" size="sm" arrow onPress={() => router.navigate('/habits')} />
          }
        />
        {asked.length > 0 ? (
          <View style={styles.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: asked.length, now: done }}>
            <View style={[styles.progressFill, { flex: share }]} />
            <View style={{ flex: 1 - share }} />
          </View>
        ) : null}
        {open.length > 0 ? (
          <View>
            {open.map((row) => (
              <HabitRow
                key={row.key}
                item={row.item}
                title={row.title}
                meta={row.meta}
                canLog
                undo={null}
                onToggle={log}
                onUndo={() => undefined}
              />
            ))}
          </View>
        ) : asked.length > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon icon={Check} size={18} tone="link" />
            <Text variant="body" tone="link">
              {t('practice.celebrate.dayDone')}
            </Text>
          </View>
        ) : null}
      </View>
    </>
  );
}

// ── The public sections ────────────────────────────────────────────────────────────────────────────────────

function DoorsSection({ before }: Before) {
  const styles = useStyles(makeStyles);
  const title = useSectionTitle('doors');
  return (
    <>
      {before}
      <View style={styles.section}>
        <SectionHeader title={title} />
        <HomeDoors />
      </View>
    </>
  );
}

function MomentsSection({ before }: Before) {
  const title = useSectionTitle('moments');
  const moments = useHomeMoments();
  const programs = usePracticeStore((st) => st.store.programs);
  const signedIn = useAuthStore((st) => st.user !== null);
  // A row about a sin the member already works on opens «لحظة مجاهدة» for that program; every other row opens its page
  // (owner round 8, item 8: each row lands where its label promises).
  function openMoment(moment: HomeMomentDto) {
    const hasProgram = signedIn && moment.topic.type === 'sin' && activePrograms(programs).some((p) => p.sinSlug === moment.topic.slug);
    if (hasProgram) {
      setMomentSource(moment.topic.slug);
      router.push('/practice/moment');
      return;
    }
    router.push(moment.topic.path as Href);
  }
  const list = moments.data ?? [];
  // Ours, from the API; nothing to show (none published, loading, offline without a cache): no section, no divider.
  if (list.length === 0) return null;
  return (
    <>
      {before}
      <Section title={title}>
        <View>
          {list.map((moment, i) => (
            <ListRow
              key={moment.key}
              icon={MOMENT_ICONS[moment.icon] ?? Sparkles}
              title={moment.label}
              hint={moment.situation ?? undefined}
              onPress={() => openMoment(moment)}
              last={i === list.length - 1}
            />
          ))}
        </View>
      </Section>
    </>
  );
}

function FeaturedSection({ before }: Before) {
  const reminder = useReminderOfTheDay();
  // No text today (null), not loading and no error: nothing, not even the divider.
  if (!reminder.data && !reminder.isLoading && !reminder.isError) return null;
  return (
    <>
      {before}
      <FeaturedReminder
        quote={reminder.data}
        isLoading={reminder.isLoading}
        isError={reminder.isError}
        onRetry={() => void reminder.refetch()}
      />
    </>
  );
}
