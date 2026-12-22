/**
 * The fields of «أضف» (kept apart from app/practice/add.tsx and AddStepBody.tsx): the reminder times and days, a
 * strategy line, far/near with the small start and the optional floor, the load check, «يوم صعب» and the review rows,
 * arranged in the steps of habits-view.ts `addSteps`.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CircleAlert, CircleCheck, Lightbulb, LockKeyhole, Plus, TriangleAlert } from 'lucide-react-native';
import {
  catalogMatchesFor,
  cleanCustomHabitTitle,
  CUSTOM_HABIT_KEY,
  CUSTOM_HABIT_TITLE_MAX,
  CUSTOM_HABIT_UNITS,
  LADDER,
  SELF_MESSAGE_MAX_LENGTH,
  type CustomHabitUnit,
  type DeedWindow,
} from '@thekra/practice-core';
import { SlotsEditor, WeekdayPicker, type SlotChoice } from '@/components/practice/editors';
import { FreeMinutesField } from './FreeMinutesField';
import { pick, type CatalogHabit, type UiLocale } from '@/lib/practice/catalog-types';
import { HARD_DAY_PLANS } from '@/lib/practice/habits-view';
import type { Distance } from '@/lib/practice/plan-view';
import { foldSearch } from '@/lib/practice/sin-program-view';
import { radius, space, useStyles, useTheme, type Theme } from '@/theme';
import { BottomSheet, Button, CheckRow, Chip, ErrorText, Field, ForwardChevron, Icon, NextStep, Notice, Text, TextLink, Wrap } from '@/ui';

const DISTANCES: Distance[] = ['far', 'near'];

const makeStyles = (t: Theme) => ({
  group: { gap: space.md },
  /** The same spacing as «تخفَّف»'s sin list, so both pickers line up. */
  options: { gap: space.sm },
  /** «القدر»'s tips: the bulb once, then the lines (as `Notice`'s row). */
  tips: { flexDirection: 'row' as const, gap: space.sm, alignItems: 'flex-start' as const },
  tipIcon: { marginTop: 4 },
  tipList: { flex: 1, gap: space.xs },
  tipRow: { flexDirection: 'row' as const, gap: space.xs },
  tipText: { flex: 1 },
  overRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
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
  /** A catalog habit chosen in place of a habit of the member's own (owner round 8, W6). */
  onChooseHabit: (key: string) => void;
}

interface IHabitPickerProps {
  habits: readonly CatalogHabit[];
  locale: UiLocale;
  selectedKey: string | null;
  onSelect: (key: string) => void;
  /** The muted line under a habit's name. */
  hintOf: (habit: CatalogHabit) => string;
  /** The habit named with «إضافة أخرى» ({@link OwnHabitAdd}), the first row once named. */
  own: Pick<IOwnHabitChoice, 'title' | 'unit'>;
  /** The search text: kept by the screen, so «إضافة أخرى» beside the title opens on it. */
  query: string;
  onQuery: (query: string) => void;
}

/**
 * The habit list of «أضف» and of the first-run steps (owner 2026-12-21): one search field above it that filters as the
 * member types (as «تخفَّف»'s sin list does). «إضافة أخرى» sits beside the screen's title (owner round 8, W6); a habit
 * named there is the first row, chosen.
 */
export function HabitPicker({ habits, locale, selectedKey, onSelect, hintOf, own, query, onQuery }: IHabitPickerProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const needle = foldSearch(query);
  const shown = needle === '' ? habits : habits.filter((h) => foldSearch(pick(h, 'title', locale)).includes(needle));
  const ownTitle = cleanCustomHabitTitle(own.title);
  return (
    <View style={styles.group}>
      <Field
        label={t('practice.add.own.search')}
        value={query}
        onChangeText={onQuery}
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
    </View>
  );
}

interface IOwnHabitAddProps {
  /** The field's text when the sheet opens: the search text, else the name already given. */
  initialName: string;
  choice: IOwnHabitChoice;
  /** The catalog the name is compared with, the habits already added among them. */
  habits: readonly CatalogHabit[];
  locale: UiLocale;
  /** True for a habit already in the member's habits: named, but not offered. */
  isTaken: (key: string) => boolean;
}

/**
 * «إضافة أخرى»: a bottom sheet that asks only the habit's name and how it is tracked, then hands them to the flow, whose
 * later steps are the catalog habit's (practice-core `customHabitTemplate`). The name syncs in clear like any plan, so a
 * line sends a sin to «تخفَّف», where the name is encrypted. The name is compared with the catalog as it is typed
 * (owner round 8, W6): a habit the list already has is offered instead, and the sheet's button chooses it.
 */
export function OwnHabitAdd({ initialName, choice, habits, locale, isTaken }: IOwnHabitAddProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<CustomHabitUnit>(choice.unit);
  const cleaned = cleanCustomHabitTitle(name);
  const { exact, similar } = useMemo(() => catalogMatchesFor(name, habits), [name, habits]);
  const offered = similar.filter((h) => !isTaken(h.key));
  const exactTaken = exact !== null && isTaken(exact.key);

  const handleOpen = useCallback(() => {
    setName(cleanCustomHabitTitle(initialName) ?? '');
    setUnit(choice.unit);
    setOpen(true);
  }, [initialName, choice.unit]);
  const handleClose = useCallback(() => setOpen(false), []);
  const chooseHabit = useCallback(
    (key: string) => {
      setOpen(false);
      choice.onChooseHabit(key);
    },
    [choice],
  );
  const handleConfirm = useCallback(() => {
    if (!cleaned || exactTaken) return;
    if (exact) {
      chooseHabit(exact.key);
      return;
    }
    setOpen(false);
    choice.onConfirm(cleaned, unit);
  }, [cleaned, unit, choice, exact, exactTaken, chooseHabit]);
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
        footer={
          <Button
            label={exact ? t('practice.add.own.choose') : t('practice.add.own.next')}
            size="lg"
            arrow
            onPress={handleConfirm}
            disabled={!cleaned || exactTaken}
          />
        }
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
        {exact ? (
          <NextStep>
            <Text variant="small">
              {exactTaken ? t('practice.add.own.inPlans', { title: pick(exact, 'title', locale) }) : t('practice.add.own.inList', { title: pick(exact, 'title', locale) })}
            </Text>
          </NextStep>
        ) : (
          <>
            {offered.length > 0 ? (
              <View style={styles.group} accessibilityLiveRegion="polite">
                <Text variant="small" tone="muted">
                  {t('practice.add.own.similar')}
                </Text>
                <Wrap>
                  {offered.map((h) => (
                    <Chip key={h.key} label={pick(h, 'title', locale)} onPress={() => chooseHabit(h.key)} />
                  ))}
                </Wrap>
              </View>
            ) : null}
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
          </>
        )}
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
  /** Reminded before its prayer (catalog `beforePrayer`). */
  beforePrayer?: boolean;
}

export function ScheduleFields({ window, slots, onSlots, weekdays, onWeekdays, reminder, beforePrayer }: IScheduleFieldsProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <>
      <SlotsEditor slots={slots} onChange={onSlots} window={window} reminder={reminder} beforePrayer={beforePrayer} />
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
} as const;

/** A strategy line of «أضف»: «اربطها بصلاة» in «الوقت». */
export function StrategyLine({ strategy }: { strategy: keyof typeof STRATEGY_TITLES }) {
  const { t, i18n } = useTranslation();
  const info = STRATEGY_TITLES[strategy];
  return <Notice icon={Lightbulb}>{`${i18n.language === 'en' ? info.en : info.ar}: ${t(`practice.strategies.items.${strategy}.idea`)}`}</Notice>;
}

/**
 * The tips of «القدر» as one list under a bulb (owner round 8, W10): forming the habit over doing a lot, then the very
 * small start, or for one already near the habit, building on what they have (owner 2026-12-20).
 */
export function AmountTips({ near }: { near: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const tips = [t('practice.add.startHint'), near ? t('practice.add.nearNote.idea') : t('practice.strategies.items.start-tiny.idea')];
  return (
    <View style={styles.tips} accessibilityLabel={t('practice.add.tipsLabel')}>
      <View style={styles.tipIcon}>
        <Icon icon={Lightbulb} size={17} tone="link" />
      </View>
      <View style={styles.tipList}>
        {tips.map((tip) => (
          <View key={tip} style={styles.tipRow}>
            <Text variant="small" tone="muted">
              •
            </Text>
            <Text variant="small" tone="muted" style={styles.tipText}>
              {tip}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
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
      <NextStep>{t(startKey, { amount: amountLabel(amount) })}</NextStep>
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

/** «لا أفعلها الآن» and the ladder's steps up to `cap`: what «عددك الآن» and «هدفك» offer for an act of worship. */
function ladderUpTo(cap: number, withZero: boolean): number[] {
  const steps = LADDER.filter((n) => n <= cap);
  return withZero ? [0, ...steps] : steps;
}

interface IWorshipTargetFieldsProps {
  current: number;
  onCurrent: (n: number) => void;
  target: number;
  onTarget: (n: number) => void;
  /** The habit's ceiling, or the ladder's last step. */
  cap: number;
  minimum: number | null;
  onMinimum: (n: number | null) => void;
  amountLabel: (n: number) => string;
}

/** «منهجية الزلّات» for an act of worship: «عددك الآن» and «هدفك» (his own choice), then «القدر الأدنى». */
export function WorshipTargetFields({ current, onCurrent, target, onTarget, cap, minimum, onMinimum, amountLabel }: IWorshipTargetFieldsProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const floors = LADDER.filter((v) => v < target);
  return (
    <>
      <View style={styles.group}>
        <Text variant="heading" accessibilityRole="header">
          {t('habitsHub.add.method.currentWorship')}
        </Text>
        <Wrap>
          {ladderUpTo(cap, true).map((v) => (
            <Chip key={v} label={v === 0 ? t('habitsHub.add.method.none') : amountLabel(v)} selected={current === v} onPress={() => onCurrent(v)} />
          ))}
        </Wrap>
      </View>
      <View style={styles.group}>
        <Text variant="heading" accessibilityRole="header">
          {t('habitsHub.add.method.targetWorship')}
        </Text>
        <Text variant="small" tone="muted">
          {t('habitsHub.add.method.targetWorshipHint')}
        </Text>
        <Wrap>
          {ladderUpTo(cap, false).map((v) => (
            <Chip key={v} label={amountLabel(v)} selected={target === v} onPress={() => onTarget(v)} />
          ))}
        </Wrap>
      </View>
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

interface ISlipTargetFieldsProps {
  /** What one slip is in this habit («كذبة»). */
  slip: string;
  current: string;
  onCurrent: (text: string) => void;
  target: string;
  /** Absent for a sin that wrongs people: its target is 0 from the first day, and the count is for knowing only. */
  onTarget?: (text: string) => void;
  currentError?: string | null;
  targetError?: string | null;
}

/**
 * «منهجية الزلّات» for leaving a sin: how many times a day now, and the near target; the final goal is none at all and is
 * not asked. One line says that what is counted is what he did, not what crossed his mind.
 */
export function SlipTargetFields({ slip, current, onCurrent, target, onTarget, currentError, targetError }: ISlipTargetFieldsProps) {
  const { t } = useTranslation();
  return (
    <>
      {/* A sin that wrongs people has no near target: its goal is none from the first day (round 9, م1). */}
      <NextStep>{t(onTarget ? 'habitsHub.add.method.goal' : 'habitsHub.add.method.goalIbad')}</NextStep>
      <Text>{t('habitsHub.add.method.slipIs', { slip })}</Text>
      <Field
        label={t('habitsHub.add.method.currentSlips')}
        hint={t('habitsHub.add.method.actsNotThoughts')}
        error={currentError}
        value={current}
        onChangeText={onCurrent}
        keyboardType="number-pad"
        inputMode="numeric"
        returnKeyType="done"
        maxLength={3}
      />
      {onTarget ? (
        <Field
          label={t('habitsHub.add.method.targetSlips')}
          hint={t('habitsHub.add.method.targetSlipsHint')}
          error={targetError}
          value={target}
          onChangeText={onTarget}
          keyboardType="number-pad"
          inputMode="numeric"
          returnKeyType="done"
          maxLength={3}
        />
      ) : null}
    </>
  );
}

interface IEstimateFieldProps {
  /** What the member typed; null while the estimate is left as offered. */
  value: string | null;
  /** The catalog's estimate for the start amount, in minutes (at least one: practice-core `hasOwnTime`). */
  estimate: number;
  onChange: (text: string) => void;
  error?: string | null;
}

/**
 * «وقتها المتوقع» in «القدر» (owner 2026-12-21), only for a habit with a time of its own: filled with our estimate for
 * the start amount, to keep or change, with no line about the estimate (owner round 8, W1).
 */
export function EstimateField({ value, estimate, onChange, error }: IEstimateFieldProps) {
  const { t } = useTranslation();
  return (
    <Field
      label={t('habitsHub.add.estimateLabel')}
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

interface ILoadCheckProps {
  /** Known (saved, or chosen here and saved with the habit), else null. */
  free: number | null;
  /** The free minutes are already saved: no question, only the result. */
  asked: boolean;
  /** «كم دقيقة حرة لديك في اليوم؟» answered (saved with the habit). */
  onChooseFree: (minutes: number) => void;
  /** The habits' minutes on the busiest day of the week, with this one added (practice-core `weekPeakLoad`). */
  load: number;
  /**
   * Opens «القدر», to lower the amount when the habits pass the free time. Left out when lowering this habit cannot help:
   * it takes no time of its own, or it has no «القدر» step.
   */
  onLower?: () => void;
}

/**
 * The load check of «المراجعة» (owner 2026-12-21): the free minutes asked once, with the first habit; then the habits'
 * time against them, a quiet line while it fits and a gentle note with «قلّل القدر» once it passes them.
 */
export function LoadCheck({ free, asked, onChooseFree, load, onLower }: ILoadCheckProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  // One tree whether or not the minutes are chosen yet: the slider stays mounted, so the first drag is not cut.
  return (
    <View style={styles.group}>
      {asked ? null : (
        <FreeMinutesField label={t('habitsTab.add.freeQuestion')} value={free} onChange={onChooseFree} />
      )}
      {free === null ? null : <LoadLine free={free} load={load} onLower={onLower} />}
    </View>
  );
}

function LoadLine({ free, load, onLower }: Pick<ILoadCheckProps, 'load' | 'onLower'> & { free: number }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const minutes = (n: number) => t('practice.duties.minutes', { count: n });
  return (
    <>
      <View style={styles.tips}>
        <View style={styles.tipIcon}>
          {load > free ? (
            <Icon icon={TriangleAlert} size={17} tone="destructive" />
          ) : load === free ? (
            <Icon icon={CircleAlert} size={17} />
          ) : (
            <Icon icon={CircleCheck} size={17} tone="link" />
          )}
        </View>
        <Text variant="body" style={styles.tipText}>
          {t('practice.duties.load', { load: minutes(load), free: minutes(free) })}
        </Text>
      </View>
      {load > free ? (
        <NextStep>
          <View style={styles.overRow}>
            <Text variant="small" style={styles.tipText}>
              {onLower ? t('practice.duties.over') : t('practice.duties.overOthers')}
            </Text>
            {onLower ? <Button label={t('practice.duties.lower')} variant="outline" size="sm" onPress={onLower} /> : null}
          </View>
        </NextStep>
      ) : null}
    </>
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
