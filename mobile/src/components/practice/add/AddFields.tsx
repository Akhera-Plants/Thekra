/**
 * The fields of «أضف» (kept apart from app/practice/add.tsx and AddStepBody.tsx): the reminder times and days, a
 * strategy line, far/near with the small start and the optional floor, the load check, «يوم صعب» and the review rows,
 * arranged in the steps of habits-view.ts `addSteps`.
 */

import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CircleCheck, Lightbulb, LockKeyhole, Plus } from 'lucide-react-native';
import {
  cleanCustomHabitTitle,
  CUSTOM_HABIT_KEY,
  CUSTOM_HABIT_TITLE_MAX,
  CUSTOM_HABIT_UNITS,
  FREE_MINUTE_CHOICES,
  SELF_MESSAGE_MAX_LENGTH,
  type CustomHabitUnit,
  type DeedWindow,
} from '@thekra/practice-core';
import { SlotsEditor, WeekdayPicker, type SlotChoice } from '@/components/practice/editors';
import { pick, type CatalogHabit, type UiLocale } from '@/lib/practice/catalog-types';
import { HARD_DAY_PLANS } from '@/lib/practice/habits-view';
import type { Distance } from '@/lib/practice/plan-view';
import { foldSearch } from '@/lib/practice/sin-program-view';
import { radius, space, useStyles, useTheme, type Theme } from '@/theme';
import { BottomSheet, Button, CheckRow, Chip, ErrorText, Field, ForwardChevron, NextStep, Notice, Text, TextLink, Wrap } from '@/ui';

const DISTANCES: Distance[] = ['far', 'near'];

const makeStyles = (t: Theme) => ({
  group: { gap: space.md },
  /** The same spacing as «تخفَّف»'s sin list, so both pickers line up. */
  options: { gap: space.sm },
  notListed: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, columnGap: space.sm, rowGap: space.xs },
  summary: { gap: 2, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  summaryTap: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  summaryText: { flex: 1, minWidth: 0, gap: 2 },
  pressed: { backgroundColor: t.colors.accent, borderRadius: radius.control },
});

export interface IOwnHabitChoice {
  /** The name given in the sheet ('' until then). */
  title: string;
  unit: CustomHabitUnit;
  onConfirm: (title: string, unit: CustomHabitUnit) => void;
}

interface IHabitPickerProps {
  habits: readonly CatalogHabit[];
  locale: UiLocale;
  selectedKey: string | null;
  onSelect: (key: string) => void;
  /** The muted line under a habit's name. */
  hintOf: (habit: CatalogHabit) => string;
  own: IOwnHabitChoice;
}

/**
 * The habit list of «أضف» and of the first-run steps (owner 2026-12-21): one search field above it that filters as the
 * member types (as «تخفَّف»'s sin list does), and under it «إضافة أخرى», which names a habit that is not in the list
 * (starting from the search text). Once named, that habit is the first row, chosen.
 */
export function HabitPicker({ habits, locale, selectedKey, onSelect, hintOf, own }: IHabitPickerProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [query, setQuery] = useState('');
  const needle = foldSearch(query);
  const shown = needle === '' ? habits : habits.filter((h) => foldSearch(pick(h, 'title', locale)).includes(needle));
  const ownTitle = cleanCustomHabitTitle(own.title);
  return (
    <View style={styles.group}>
      <Field
        label={t('practice.add.own.search')}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        autoCapitalize="none"
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="search"
      />
      <View style={styles.options} accessibilityRole="radiogroup">
        {ownTitle ? (
          <CheckRow
            radio
            title={ownTitle}
            hint={t('practice.add.own.chosenHint', { unit: t(`practice.add.own.${own.unit}`) })}
            checked={selectedKey === CUSTOM_HABIT_KEY}
            onPress={() => onSelect(CUSTOM_HABIT_KEY)}
          />
        ) : null}
        {shown.map((h) => (
          <CheckRow key={h.key} radio title={pick(h, 'title', locale)} hint={hintOf(h)} checked={selectedKey === h.key} onPress={() => onSelect(h.key)} />
        ))}
        {shown.length === 0 ? (
          <Text variant="small" tone="muted">
            {t('practice.add.own.noMatch')}
          </Text>
        ) : null}
      </View>
      <View style={styles.notListed}>
        <Text variant="small" tone="muted">
          {t('practice.add.own.notListed')}
        </Text>
        <OwnHabitAdd initialName={query.trim() || own.title} choice={own} />
      </View>
    </View>
  );
}

/**
 * «إضافة أخرى»: a bottom sheet that asks only the habit's name and how it is tracked, then hands them to the flow, whose
 * later steps are the catalog habit's (practice-core `customHabitTemplate`). The name syncs in clear like any plan, so a
 * line sends a sin to «تخفَّف», where the name is encrypted.
 */
function OwnHabitAdd({ initialName, choice }: { initialName: string; choice: IOwnHabitChoice }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<CustomHabitUnit>(choice.unit);
  const cleaned = cleanCustomHabitTitle(name);

  const handleOpen = useCallback(() => {
    setName(cleanCustomHabitTitle(initialName) ?? '');
    setUnit(choice.unit);
    setOpen(true);
  }, [initialName, choice.unit]);
  const handleClose = useCallback(() => setOpen(false), []);
  const handleConfirm = useCallback(() => {
    if (!cleaned) return;
    setOpen(false);
    choice.onConfirm(cleaned, unit);
  }, [cleaned, unit, choice]);
  const handleSinLink = useCallback(() => {
    setOpen(false);
    router.push('/practice/sin-program');
  }, []);

  return (
    <>
      <Button label={t('practice.add.own.addOther')} icon={Plus} variant="outline" size="sm" onPress={handleOpen} />
      <BottomSheet
        visible={open}
        title={t('practice.add.own.option')}
        onClose={handleClose}
        footer={<Button label={t('practice.add.own.next')} size="lg" arrow onPress={handleConfirm} disabled={!cleaned} />}
      >
        <Text tone="muted">{t('practice.add.own.optionHint')}</Text>
        <Field
          label={t('practice.add.own.nameLabel')}
          value={name}
          onChangeText={setName}
          placeholder={t('practice.add.own.namePlaceholder')}
          maxLength={CUSTOM_HABIT_TITLE_MAX}
          autoFocus
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="done"
          onSubmitEditing={handleConfirm}
        />
        <View style={styles.group}>
          <Text variant="heading" accessibilityRole="header">
            {t('practice.add.own.unitLegend')}
          </Text>
          <Wrap>
            {CUSTOM_HABIT_UNITS.map((u) => (
              <Chip key={u} label={t(`practice.add.own.${u}`)} selected={unit === u} onPress={() => setUnit(u)} />
            ))}
          </Wrap>
        </View>
        <Notice icon={LockKeyhole}>{t('practice.add.own.sinNote')}</Notice>
        <TextLink label={t('practice.add.own.sinLink')} onPress={handleSinLink} />
      </BottomSheet>
    </>
  );
}

interface IScheduleFieldsProps {
  window?: DeedWindow;
  slots: SlotChoice[];
  onSlots: (slots: SlotChoice[]) => void;
  weekdays: number[] | null;
  onWeekdays: (days: number[]) => void;
  /** A periodic act: the window is when we remind of it. */
  reminder?: boolean;
}

export function ScheduleFields({ window, slots, onSlots, weekdays, onWeekdays, reminder }: IScheduleFieldsProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <>
      <SlotsEditor slots={slots} onChange={onSlots} window={window} reminder={reminder} />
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

/** «ابدأ صغيرًا جدًا» لمن هو بعيد عن العادة، و«ابنِ على ما عندك» لمن هو قريب منها (صاحب المشروع، 2026-12-20). */
export function StrategyLine({ strategy }: { strategy: keyof typeof STRATEGY_TITLES | 'build-on-near' }) {
  const { t, i18n } = useTranslation();
  if (strategy === 'build-on-near') return <Notice icon={Lightbulb}>{`${t('practice.add.nearNote.title')}: ${t('practice.add.nearNote.idea')}`}</Notice>;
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
  /** قدر البداية واحد لمن بعُد عنها ومن قرُب، فلا يُسأل عن القرب. */
  sameStart?: boolean;
}

/** «ما مدى قربك من هذه العادة الآن؟» → the very small start, then the optional «القدر الأدنى». */
export function AmountFields({ distance, onDistance, amount, floors, minimum, onMinimum, amountLabel, sameStart }: IAmountFieldsProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const startKey = sameStart ? 'practice.add.startAmountSame' : distance === 'near' ? 'practice.add.startAmountNear' : 'practice.add.startAmount';
  return (
    <>
      {sameStart ? null : (
        <View style={styles.group} accessibilityRole="radiogroup">
          {DISTANCES.map((value) => (
            <CheckRow key={value} radio title={t(`practice.add.${value}`)} hint={t(`practice.add.${value}Hint`)} checked={distance === value} onPress={() => onDistance(value)} />
          ))}
        </View>
      )}
      <NextStep title={t(startKey, { amount: amountLabel(amount) })}>{t('practice.add.startHint')}</NextStep>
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

interface IEstimateFieldProps {
  /** What the member typed; null while the estimate is left as offered. */
  value: string | null;
  /** The catalog's estimate for the start amount, in minutes (0: none of its own). */
  estimate: number;
  /** The start amount in words («ركعتان»). */
  amount: string;
  onChange: (text: string) => void;
  error?: string | null;
}

/** «وقتها المتوقع» in «القدر» (owner 2026-12-21): our estimate for the start amount, to keep or change. */
export function EstimateField({ value, estimate, amount, onChange, error }: IEstimateFieldProps) {
  const { t } = useTranslation();
  const hint =
    estimate > 0
      ? t('habitsHub.add.estimateHint', { amount, time: t('practice.duties.minutes', { count: estimate }) })
      : t('habitsHub.add.estimateNone');
  return (
    <Field
      label={t('habitsHub.add.estimateLabel')}
      hint={hint}
      error={error}
      value={value ?? String(estimate)}
      onChangeText={onChange}
      keyboardType="number-pad"
      inputMode="numeric"
      returnKeyType="done"
      maxLength={3}
    />
  );
}

/** «كم دقيقة حرة لديك في اليوم؟»: practice-core `FREE_MINUTE_CHOICES` as chips (the first habit's question). */
function FreeChoices({ value, onChange }: { value: number | null; onChange: (minutes: number) => void }) {
  const { t } = useTranslation();
  return (
    <Wrap>
      {FREE_MINUTE_CHOICES.map((m) => (
        <Chip key={m} label={t('practice.duties.minutes', { count: m })} selected={value === m} onPress={() => onChange(m)} />
      ))}
    </Wrap>
  );
}

interface ILoadCheckProps {
  /** Known (saved, or chosen here and saved with the habit), else null. */
  free: number | null;
  /** The free minutes are already saved: no question, only the result. */
  asked: boolean;
  /** «كم دقيقة حرة لديك في اليوم؟» answered (saved with the habit). */
  onChooseFree: (minutes: number) => void;
  /** The habits' minutes on the busiest day of the week, with this one added (practice-core `weekPeakLoad`). */
  load: number;
  /** Opens «القدر», to lower the amount when the habits pass the free time. */
  onLower: () => void;
}

/**
 * The load check of «المراجعة» (owner 2026-12-21): the free minutes asked once, with the first habit; then the habits'
 * time against them, a quiet line while it fits and a gentle note with «قلّل القدر» once it passes them.
 */
export function LoadCheck({ free, asked, onChooseFree, load, onLower }: ILoadCheckProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const minutes = (n: number) => t('practice.duties.minutes', { count: n });
  const question = asked ? null : (
    <View style={styles.group}>
      <Text variant="heading" accessibilityRole="header">
        {t('habitsTab.add.freeQuestion')}
      </Text>
      <Text variant="small" tone="muted">
        {t('habitsTab.add.freeHint')}
      </Text>
      <FreeChoices value={free} onChange={onChooseFree} />
    </View>
  );
  if (free === null) return question;
  return (
    <View style={styles.group}>
      {question}
      <Text variant="body">{t('practice.duties.load', { load: minutes(load), free: minutes(free) })}</Text>
      {load > free ? (
        <NextStep>
          <View style={styles.group}>
            <Text variant="small">{t('practice.duties.over')}</Text>
            <Button label={t('practice.duties.lower')} variant="outline" size="sm" onPress={onLower} />
          </View>
        </NextStep>
      ) : (
        <Notice icon={CircleCheck}>{t('practice.duties.ok')}</Notice>
      )}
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
