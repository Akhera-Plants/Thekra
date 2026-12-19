/**
 * The fields of «أضف» (kept apart from app/practice/add.tsx and AddStepBody.tsx): the reminder times and days, a
 * strategy line, far/near with the small start and the optional floor, the load check, «يوم صعب» and the review rows,
 * arranged in the steps of habits-view.ts `addSteps`.
 */

import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CircleCheck, Lightbulb, LockKeyhole } from 'lucide-react-native';
import {
  CUSTOM_HABIT_TITLE_MAX,
  CUSTOM_HABIT_UNITS,
  dailyLoad,
  loadWarning,
  SELF_MESSAGE_MAX_LENGTH,
  type CustomHabitUnit,
  type DeedWindow,
  type LocalDate,
  type Plan,
} from '@thekra/practice-core';
import { SlotsEditor, WeekdayPicker, type SlotChoice } from '@/components/practice/editors';
import { HARD_DAY_PLANS } from '@/lib/practice/habits-view';
import type { Distance } from '@/lib/practice/plan-view';
import { radius, space, useStyles, useTheme, type Theme } from '@/theme';
import { CheckRow, Chip, ErrorText, Field, ForwardChevron, NextStep, Notice, Text, TextLink, Wrap } from '@/ui';

const DISTANCES: Distance[] = ['far', 'near'];
const FREE_CHOICES = [15, 30, 60, 90, 120, 180];

const makeStyles = (t: Theme) => ({
  group: { gap: space.md },
  summary: { gap: 2, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  summaryTap: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  summaryText: { flex: 1, minWidth: 0, gap: 2 },
  pressed: { backgroundColor: t.colors.accent, borderRadius: radius.control },
});

export interface IOwnHabitFieldsProps {
  checked: boolean;
  name: string;
  unit: CustomHabitUnit;
  error: string | null;
  onChoose: () => void;
  onName: (name: string) => void;
  onUnit: (unit: CustomHabitUnit) => void;
}

/**
 * «عادة ليست في القائمة» (owner 2026-12-19), the last choice of «العادة»: chosen, it asks only the name and how the habit
 * is tracked (times or minutes); the later steps are the catalog habit's (practice-core `customHabitTemplate`). The name
 * syncs in clear like any plan, so a line sends a sin to «تخفَّف», where the name is encrypted.
 */
export function OwnHabitFields({ checked, name, unit, error, onChoose, onName, onUnit }: IOwnHabitFieldsProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.group}>
      <CheckRow radio title={t('practice.add.own.option')} hint={t('practice.add.own.optionHint')} checked={checked} onPress={onChoose} />
      {checked ? (
        <View style={styles.group}>
          <Field
            label={t('practice.add.own.nameLabel')}
            value={name}
            onChangeText={onName}
            placeholder={t('practice.add.own.namePlaceholder')}
            maxLength={CUSTOM_HABIT_TITLE_MAX}
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="done"
            error={error ?? undefined}
          />
          <View style={styles.group}>
            <Text variant="heading" accessibilityRole="header">
              {t('practice.add.own.unitLegend')}
            </Text>
            <Wrap>
              {CUSTOM_HABIT_UNITS.map((u) => (
                <Chip key={u} label={t(`practice.add.own.${u}`)} selected={unit === u} onPress={() => onUnit(u)} />
              ))}
            </Wrap>
          </View>
          <Notice icon={LockKeyhole}>{t('practice.add.own.sinNote')}</Notice>
          <TextLink label={t('practice.add.own.sinLink')} onPress={() => router.push('/practice/sin-program')} />
        </View>
      ) : null}
    </View>
  );
}

interface IScheduleFieldsProps {
  window?: DeedWindow;
  slots: SlotChoice[];
  onSlots: (slots: SlotChoice[]) => void;
  weekdays: number[] | null;
  onWeekdays: (days: number[]) => void;
}

export function ScheduleFields({ window, slots, onSlots, weekdays, onWeekdays }: IScheduleFieldsProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <>
      <SlotsEditor slots={slots} onChange={onSlots} window={window} />
      {weekdays ? (
        <View style={styles.group}>
          <Text variant="heading" accessibilityRole="header">
            {t('habitsTab.plan.days')}
          </Text>
          <WeekdayPicker value={weekdays} onChange={onWeekdays} />
          {weekdays.length === 0 ? (
            <ErrorText>{t('practice.add.noReminderDays')}</ErrorText>
          ) : (
            <Text variant="small" tone="muted">
              {t('habitsTab.plan.daysPerWeek', { days: t('practice.add.daysCount', { count: weekdays.length }) })}
            </Text>
          )}
        </View>
      ) : null}
    </>
  );
}

const STRATEGY_TITLES = {
  'anchor-prayer': { ar: 'اربطها بصلاة', en: 'Tie it to a prayer' },
  'start-tiny': { ar: 'ابدأ صغيرًا جدًا', en: 'Start very small' },
} as const;

export function StrategyLine({ strategy }: { strategy: keyof typeof STRATEGY_TITLES }) {
  const { t, i18n } = useTranslation();
  const info = STRATEGY_TITLES[strategy];
  return <Notice icon={Lightbulb}>{`${i18n.language === 'en' ? info.en : info.ar}: ${t(`practice.strategies.items.${strategy}.idea`)}`}</Notice>;
}

interface IAmountFieldsProps {
  distance: Distance;
  onDistance: (d: Distance) => void;
  amount: number;
  /** The floors under the start amount (practice-core LADDER). */
  floors: readonly number[];
  minimum: number | null;
  onMinimum: (m: number | null) => void;
  amountLabel: (n: number) => string;
}

/** «ما مدى قربك من هذه العادة الآن؟» → the very small start, then the optional «القدر الأدنى». */
export function AmountFields({ distance, onDistance, amount, floors, minimum, onMinimum, amountLabel }: IAmountFieldsProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <>
      <View style={styles.group} accessibilityRole="radiogroup">
        {DISTANCES.map((value) => (
          <CheckRow key={value} radio title={t(`practice.add.${value}`)} hint={t(`practice.add.${value}Hint`)} checked={distance === value} onPress={() => onDistance(value)} />
        ))}
      </View>
      <NextStep title={t('practice.add.startAmount', { amount: amountLabel(amount) })}>{t('practice.add.startHint')}</NextStep>
      {floors.length > 0 ? (
        <View style={styles.group}>
          <Text variant="heading" accessibilityRole="header">
            {t('habitsHub.add.minimumTitle')}
          </Text>
          <Text variant="small" tone="muted">
            {t('habitsHub.add.minimumHint')}
          </Text>
          <Wrap>
            {floors.map((v) => (
              <Chip key={v} label={amountLabel(v)} selected={minimum === v} onPress={() => onMinimum(minimum === v ? null : v)} />
            ))}
          </Wrap>
        </View>
      ) : null}
    </>
  );
}

interface ILoadCheckProps {
  plans: readonly Plan[];
  free: number | null;
  today: LocalDate;
  /** «كم دقيقة حرة لديك في اليوم؟» answered (saved with the habit). */
  onChooseFree: (minutes: number) => void;
}

export function LoadCheck({ plans, free, today, onChooseFree }: ILoadCheckProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  if (free === null) {
    return (
      <View style={styles.group}>
        <Text variant="heading" accessibilityRole="header">
          {t('habitsTab.add.freeQuestion')}
        </Text>
        <Text variant="small" tone="muted">
          {t('habitsTab.add.freeHint')}
        </Text>
        <Wrap>
          {FREE_CHOICES.map((m) => (
            <Chip key={m} label={t('practice.duties.minutes', { count: m })} onPress={() => onChooseFree(m)} />
          ))}
        </Wrap>
      </View>
    );
  }
  const load = dailyLoad(plans, today);
  const over = loadWarning(plans, free, today) === 'over';
  return (
    <View style={styles.group}>
      <Text variant="body">{t('practice.duties.load', { load: String(load), free: String(free) })}</Text>
      {over ? <NextStep>{t('practice.duties.over')}</NextStep> : <Notice icon={CircleCheck}>{t('practice.duties.ok')}</Notice>}
    </View>
  );
}

interface IHardDayFieldsProps {
  ifBlocked: string;
  onIfBlocked: (v: string) => void;
  message: string;
  onMessage: (v: string) => void;
  /** «رسائلي إلى نفسي» holds its 10 already. */
  messagesFull: boolean;
}

/** «يوم صعب»: «إذا منعك شيء، فماذا تفعل؟» (a tap fills it) and one line to read on a hard day. */
export function HardDayFields({ ifBlocked, onIfBlocked, message, onMessage, messagesFull }: IHardDayFieldsProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <>
      <View style={styles.group}>
        <Field label={t('habitsTab.loop.ifBlocked')} placeholder={t('habitsTab.loop.ifBlockedPlaceholder')} value={ifBlocked} maxLength={140} onChangeText={onIfBlocked} />
        <Wrap>
          {HARD_DAY_PLANS.map((key) => {
            const text = t(`habitsHub.add.hardDay.plans.${key}`);
            return <Chip key={key} label={text} selected={ifBlocked === text} onPress={() => onIfBlocked(ifBlocked === text ? '' : text)} />;
          })}
        </Wrap>
      </View>
      <View style={styles.group}>
        <Field label={t('habitsHub.add.messageTitle')} hint={t('habitsHub.add.hardDay.messageHint')} placeholder={t('habitsHub.add.messagePlaceholder')} value={message} onChangeText={onMessage} maxLength={SELF_MESSAGE_MAX_LENGTH} multiline />
        {messagesFull ? <Notice>{t('habitsHub.messages.full')}</Notice> : null}
      </View>
    </>
  );
}

export interface IReviewRow<S extends string = string> {
  label: string;
  value: string;
  /** The step the row opens (in «أضف»'s review each row is tappable). */
  step?: S;
}

/** What will be saved; a row with a step opens it. */
export function ReviewRows<S extends string>({ rows, onJump }: { rows: readonly IReviewRow<S>[]; onJump?: (step: S) => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <View>
      {rows.map((r) => {
        const text = (
          <>
            <Text variant="caption" tone="muted">
              {r.label}
            </Text>
            <Text variant="body">{r.value}</Text>
          </>
        );
        const step = r.step;
        if (!onJump || step === undefined) {
          return (
            <View key={r.label} style={styles.summary}>
              {text}
            </View>
          );
        }
        return (
          <Pressable
            key={r.label}
            onPress={() => onJump(step)}
            android_ripple={{ color: colors.accent }}
            accessibilityRole="button"
            accessibilityHint={t('habitsHub.add.reviewEditHint')}
            style={({ pressed }) => [styles.summary, styles.summaryTap, pressed && styles.pressed]}
          >
            <View style={styles.summaryText}>{text}</View>
            <ForwardChevron size={16} tone="muted" />
          </Pressable>
        );
      })}
    </View>
  );
}
