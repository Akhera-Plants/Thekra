/**
 * «عاداتي › عاداتي» (owner round 6, §2; owner 2026-12-10/11). The habits grouped by part of the day («الصباح · النهار ·
 * المساء», hub-view `dayPartOf`: each habit's first slot, prayer anchors resolved with the day's prayer times; empty
 * parts left out), each row with its catalog icon (row-icons.ts), its completion (practice-core `habitCompletion`) as a
 * thin bar and a percent, its milestone lines «تعدّيت أصعب فترة» / «صنعت العادة», and «⋯» with «أرشِف» (the 3-day note)
 * and «احذف» (confirmed); the «رسخت؟» offers; the ONE «أضف عادة» with «3 عادات كحد أقصى»; then «الأرشيف (n من 10)»
 * (each archived habit with what a restore does now, «أعِدها», deletion in its «⋯»). No «تخفّف» rows (they live in
 * «توباتي», `LightenRow`) and no periodic acts (their own tab). No «صحبة» line: «صحبة» is not shown for now.
 *
 * At the bottom, «أدوات تعينك» opens «استراتيجيات العادات» (the owner's choice, 2026-12-11); «رسائلي إلى نفسي» is the
 * «رسائلي» button by the page title, drawn by the habits screen on every tab.
 */

import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Archive, ChevronDown, ChevronUp, Lightbulb, LockKeyhole, Plus, RotateCcw, Sprout, Trash2, TreeDeciduous, Waves, type LucideIcon } from 'lucide-react-native';
import {
  ARCHIVE_MAX,
  archiveNote,
  archivedPlans,
  deletePlan,
  establishPlan,
  graduationReady,
  habitCompletion,
  habitListRows,
  habitMilestones,
  isEstablished,
  LIMITS,
  prayerLookup,
  restorePlanInStore,
  updatePlan,
  type LocalDate,
  type Plan,
  type SinProgram,
} from '@thekra/practice-core';
import { usePracticeCatalog } from '@/lib/api/practice';
import { useSinName } from '@/components/practice/sin/use-sin-name';
import { archiveLine, byBand, dayPartOf, milestoneLines, restoreToastKey } from '@/lib/practice/hub-view';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { habitFor } from '@/lib/practice/reminders';
import { HABIT_ICONS } from '@/lib/practice/row-icons';
import { useLimits, useShortDate } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { useAuthStore } from '@/lib/stores/auth-store';
import { planTitleOf } from '@/components/practice/hub/HeartCards';
import { radius, space, useStyles, useTheme, type Theme } from '@/theme';
import { LimitSheet } from '@/components/practice/LimitSheet';
import { ActionMenu, Button, EmptyState, ForwardArrow, Icon, ListRow, Notice, SectionDivider, SectionHeader, Text, toast } from '@/ui';
import { FreeTimeRow, GenderRow } from '@/components/settings/SettingsSections';
import { ArchiveSheet, HabitAddChoiceSheet } from './HabitActions';

const makeStyles = (t: Theme) => ({
  root: { gap: space['2xl'] },
  section: { gap: space.xs },
  part: { gap: space.xs, paddingTop: space.sm },
  grow: { flex: 1, minWidth: 0, gap: 2 },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  rowLast: { borderBottomWidth: 0 },
  body: { flex: 1, minWidth: 0, gap: 4, flexDirection: 'row' as const, alignItems: 'center' as const },
  texts: { flex: 1, minWidth: 0, gap: 4 },
  bar: { height: 4, borderRadius: radius.full, backgroundColor: t.colors.muted, overflow: 'hidden' as const },
  fill: { height: 4, borderRadius: radius.full, backgroundColor: t.colors.primary },
  covered: { width: 40, height: 40, borderRadius: radius.full, backgroundColor: t.colors.muted, alignItems: 'center' as const, justifyContent: 'center' as const },
  toggle: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, minHeight: 48 },
  graduation: { gap: space.sm },
});

const openStrategies = () => router.push('/practice/strategies');

export function HabitsListTab({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const prayerCache = usePracticeStore((s) => s.prefs.prayerCache);
  const prayerCity = usePracticeStore((s) => s.prefs.prayer);
  const catalog = usePracticeCatalog(locale).data?.habits;
  const limits = useLimits(today);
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

  function add() {
    if (!limits.canAdd('sapling')) setLimitOpen(true);
    else router.push('/practice/add');
  }

  return (
    <View style={styles.root}>
      <View style={styles.section}>
        <SectionHeader
          title={t('habitsHub.habits.title')}
          lead={t('habitsHub.habits.maxLine', { max: LIMITS.sapling, count: limits.sapling.count })}
          action={plans.length > 0 ? <Button label={t('habitsHub.habits.add')} icon={Plus} size="sm" onPress={add} /> : undefined}
        />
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
                    icon={plan.habitKey ? HABIT_ICONS[plan.habitKey] : undefined}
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

      <SectionDivider />
      <HelpTools />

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

/** «أدوات تعينك»: «وقتك الحرّ في اليوم», «الجنس» and the strategies, as ordinary rows at the bottom. */
function HelpTools() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.section}>
      <SectionHeader title={t('homeLayout.tools')} />
      <FreeTimeRow />
      <GenderRow />
      <ListRow icon={Lightbulb} title={t('habitsHub.strategies.open')} hint={t('habitsHub.strategies.hint')} last onPress={openStrategies} />
    </View>
  );
}

/** «رسخت؟»: practice-core offers it for a habit kept long enough; «نعم» marks it established. */
export function GraduationOffers({ plans, today, title }: { plans: Plan[]; today: LocalDate; title: (p: Plan) => string }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const setStore = usePracticeStore((s) => s.setStore);
  return (
    <>
      {plans.map((plan) => (
        <View key={`g-${plan.id}`} style={styles.graduation}>
          <Notice tone="muted">{`${title(plan)} · ${t('practice.graduation.offer')}`}</Notice>
          <Button
            label={t('practice.graduation.action')}
            variant="outline"
            onPress={() => {
              setStore((s) => updatePlan(s, plan.id, (p) => establishPlan(p, today)));
              toast(t('habitsTab.record.establishedToast'));
            }}
          />
        </View>
      ))}
    </>
  );
}

interface IHabitRowProps {
  plan: Plan;
  title: string;
  today: LocalDate;
  last: boolean;
  onArchive: () => void;
  /** The habit's own icon (row-icons.ts); without it the sprout, or the tree once established. */
  icon?: LucideIcon;
}

export function HabitRow({ plan, title, today, last, onArchive, icon }: IHabitRowProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const setStore = usePracticeStore((s) => s.setStore);
  const signedIn = useAuthStore((s) => Boolean(s.user));
  const completion = habitCompletion(plan, today);
  const lines = milestoneLines(habitMilestones(plan, today));
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <Pressable onPress={() => router.push(`/practice/plan/${plan.id}`)} accessibilityRole="button" accessibilityLabel={completion ? `${title}. ${t('habitsHub.habits.completion', { percent: completion.percent })}` : title} style={styles.body}>
        <Icon icon={icon ?? (isEstablished(plan) ? TreeDeciduous : Sprout)} size={24} tone="link" strokeWidth={1.3} />
        <View style={styles.texts}>
          <Text variant="body" weight="medium" numberOfLines={2}>
            {title}
          </Text>
          {completion ? (
            <>
              <Text variant="caption" tone="muted">
                {t('habitsHub.habits.completionLine', { percent: completion.percent, count: completion.doneDays, target: completion.targetDays })}
              </Text>
              <View style={styles.bar}>
                <View style={[styles.fill, { width: `${completion.percent}%` }]} />
              </View>
            </>
          ) : null}
          {lines.map((key) => (
            <Text key={key} variant="small" tone="link">
              {t(key)}
            </Text>
          ))}
        </View>
      </Pressable>
      <ActionMenu
        label={t('habitsHub.habits.actions', { habit: title })}
        items={[
          { label: t('habitsHub.archive.action'), icon: Archive, hint: t('habitsHub.archive.menuHint'), onPress: onArchive },
          {
            label: t('practice.plan.delete'),
            icon: Trash2,
            destructive: true,
            onPress: () => {
              setStore((s) => deletePlan(s, plan.id));
              toast(t('practice.plan.deleted'));
            },
            confirm: { title: t('habitsHub.habits.deleteTitle', { habit: title }), message: t(signedIn ? 'practice.plan.deleteConfirmSynced' : 'practice.plan.deleteConfirm'), confirmLabel: t('common.delete') },
          },
        ]}
      />
    </View>
  );
}

/** A «تخفّف» program as a habit: covered (no name, a lock) by default; uncovered it shows the sin's name. */
export function LightenRow({ covered, program, last, onOpen }: { covered: boolean; program: SinProgram | null; last: boolean; onOpen: () => void }) {
  const shortDate = useShortDate();
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { name: sinName } = useSinName();
  const { colors } = useTheme();
  const name = covered || !program ? t('habitsHub.lighten.covered') : sinName(program.sinSlug);
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${t('habitsHub.lighten.type')}: ${name}`} style={({ pressed }) => [styles.row, last && styles.rowLast, pressed && { backgroundColor: colors.accent }]}>
      <View style={styles.covered}>
        <Icon icon={covered || !program ? LockKeyhole : Waves} size={18} tone="muted" />
      </View>
      <View style={styles.texts}>
        <Text variant="body" weight="medium">
          {name}
        </Text>
        <Text variant="caption" tone="muted">
          {program && !covered ? t('sinProgram.since', { date: shortDate(program.startedOn) }) : t('habitsHub.lighten.tapHint')}
        </Text>
      </View>
      <ForwardArrow size={16} tone="muted" />
    </Pressable>
  );
}

/** «الأرشيف»: collapsed by default; each habit with what restoring does now and «أعِدها». */
export function ArchiveSection({ plans, today, title }: { plans: Plan[]; today: LocalDate; title: (p: Plan) => string }) {
  const shortDate = useShortDate();
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const setStore = usePracticeStore((s) => s.setStore);
  const signedIn = useAuthStore((s) => Boolean(s.user));
  const limits = useLimits(today);
  const [open, setOpen] = useState(false);
  // The habit waiting for a free place: the limit sheet opens at the tap (archive one to bring this back), then it returns.
  const [waiting, setWaiting] = useState<Plan | null>(null);
  function restore(plan: Plan) {
    let reset = false;
    setStore((s) => {
      const r = restorePlanInStore(s, plan.id, today);
      reset = r.reset;
      return r.store;
    });
    toast(t(restoreToastKey(reset), { habit: title(plan) }));
  }
  return (
    <View style={styles.section}>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.toggle}>
        <Icon icon={Archive} size={20} tone="link" />
        <View style={styles.grow}>
          <Text variant="heading">{t('habitsHub.archive.title', { count: plans.length, max: ARCHIVE_MAX })}</Text>
          <Text variant="caption" tone="muted">
            {t('habitsHub.archive.lead')}
          </Text>
        </View>
        <Icon icon={open ? ChevronUp : ChevronDown} size={18} tone="muted" />
      </Pressable>
      {open ? (
        <View>
          {plans.map((plan, i) => {
            const line = archiveLine(archiveNote(plan, today));
            return (
              <View key={plan.id} style={[styles.row, i === plans.length - 1 && styles.rowLast]}>
                <View style={styles.texts}>
                  <Text variant="body" weight="medium">
                    {title(plan)}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {`${t('habitsHub.archive.since', { date: shortDate(plan.pausedOn ?? today) })} · ${t(line.key, { ...line.params, date: line.params.date ? shortDate(String(line.params.date)) : undefined })}`}
                  </Text>
                </View>
                <Button
                  label={t('habitsHub.archive.restore')}
                  icon={RotateCcw}
                  variant="outline"
                  size="sm"
                  onPress={() => {
                    if (!limits.canAdd('sapling')) {
                      setWaiting(plan);
                      return;
                    }
                    restore(plan);
                  }}
                />
                <ActionMenu
                  label={t('habitsHub.habits.actions', { habit: title(plan) })}
                  items={[
                    {
                      label: t('practice.plan.delete'),
                      icon: Trash2,
                      destructive: true,
                      onPress: () => {
                        setStore((s) => deletePlan(s, plan.id));
                        toast(t('practice.plan.deleted'));
                      },
                      confirm: { title: t('habitsHub.habits.deleteTitle', { habit: title(plan) }), message: t(signedIn ? 'practice.plan.deleteConfirmSynced' : 'practice.plan.deleteConfirm'), confirmLabel: t('common.delete') },
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>
      ) : null}
      <LimitSheet
        kind="sapling"
        visible={waiting !== null}
        limits={limits}
        onClose={() => setWaiting(null)}
        onFreed={() => {
          const plan = waiting;
          setWaiting(null);
          if (plan) restore(plan);
        }}
      />
    </View>
  );
}
