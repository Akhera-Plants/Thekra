/**
 * What becomes of a missed day of a habit (owner round 10; practice-core `make-up.ts`), shown under the habit's row, on
 * its page and as a step of «صلّحها», only while `dayToMakeUp` offers something:
 * - `later`: «عوّضها» opens the habit's line with its texts, and the same button there marks the day kept (`markMadeUp`);
 * - `substitute`: «اختر عملًا صالحًا بدلها» (after a slip in a habit of leaving a sin: «عُد بعمل صالح») opens the proposed
 *   deeds; the one done is recorded as a return (`markReturned`), and the day stays a slip.
 * Each is answered with its line and «تراجع» (`unmarkMadeUp`). No time limit is stated beyond the habit's own line: a row
 * still waiting for the sheikh carries a neutral line. After its time only an act already done in it may be
 * entered, and a line says so in its place.
 */

import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  dayToMakeUp,
  isArchived,
  isSlipsPlan,
  MAKE_UP_TEXTS,
  markMadeUp,
  markReturned,
  reviewDayOf,
  RIGHT_GIVEN,
  unmarkMadeUp,
  updatePlan,
  type LocalDate,
  type MadeUp,
  type MakeUpOffered,
  type Plan,
  type Store,
} from '@thekra/practice-core';
import { useEvidence, usePracticeCatalog } from '@/lib/api/practice';
import { shortDayTitle } from '@/lib/practice/calendar-grid';
import { pick, type CatalogHabit } from '@/lib/practice/catalog-types';
import { nowTime } from '@/lib/practice/format';
import { habitMakeUpView, makeUpEntryDay, proposedDeeds, type HabitMakeUpView } from '@/lib/practice/habits-view';
import { currentPrayerLookup } from '@/lib/practice/prayer';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useDateNames, usePlanDays, useShortDate } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { EvidenceList } from '@/components/practice/EvidenceList';
import { useNow } from '@/components/practice/habits/use-now';
import { space, useStyles } from '@/theme';
import { BottomSheet, Button, CheckRow, Text, toast } from '@/ui';

const makeStyles = () => ({
  choices: { gap: space.sm },
  made: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  madeText: { flex: 1, minWidth: 0 },
});

export interface MakeUpOfferView {
  offered: MakeUpOffered;
  view: HabitMakeUpView;
  /** The deeds proposed in its place (`substitute`). */
  deeds: CatalogHabit[];
  /** The day the act is entered on. */
  on: LocalDate;
  /** The habit's own line, or that an act done in its time may still be entered. */
  line: string;
}

/** What the last missed day of each plan may still have now, by plan id; a plan with nothing to offer is left out. */
export function useMakeUpOffers(plans: readonly Plan[], today: LocalDate): ReadonlyMap<string, MakeUpOfferView> {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const store = usePracticeStore((s) => s.store);
  const catalog = usePracticeCatalog(locale).data;
  const planDays = usePlanDays();
  const now = useNow();
  return useMemo(() => {
    const out = new Map<string, MakeUpOfferView>();
    if (!catalog) return out;
    const moment = { date: today, time: nowTime(now) };
    const opts = { ...planDays, prayerTimesOn: currentPrayerLookup(), reviewDay: reviewDayOf(store) };
    for (const plan of plans) {
      const view = habitMakeUpView(plan, catalog, locale);
      const offered = view && !isArchived(plan) ? dayToMakeUp(store, plan, view.rule, moment, opts) : null;
      if (!view || !offered) continue;
      const deeds = offered.kind === 'substitute' ? proposedDeeds(offered.substitutes, catalog.habits) : [];
      const on = offered.kind === 'later' ? makeUpEntryDay(store, plan, offered, today) : deeds.length > 0 ? today : null;
      const line = offered.kind === 'later' && !offered.isOpen ? t('habitsHub.makeUp.late') : view.line;
      if (on) out.set(plan.id, { offered, view, deeds, on, line });
    }
    return out;
  }, [catalog, locale, now, plans, planDays, store, t, today]);
}

/** {@link useMakeUpOffers} for one plan. */
export function useMakeUpOffer(plan: Plan, today: LocalDate): MakeUpOfferView | undefined {
  const plans = useMemo(() => [plan], [plan]);
  return useMakeUpOffers(plans, today).get(plan.id);
}

/** Its button: «عوّضها», «اختر عملًا صالحًا بدلها», or «عُد بعمل صالح» after a slip in a habit of leaving a sin. */
export function makeUpActionKey(plan: Plan, offered: MakeUpOffered): string {
  if (offered.kind === 'later') return 'habitsHub.makeUp.later';
  return isSlipsPlan(plan) ? 'habitsHub.makeUp.afterSlip' : 'habitsHub.makeUp.substitute';
}

interface IMakeUpActionProps {
  plan: Plan;
  offer: MakeUpOfferView;
  title: string;
  today: LocalDate;
}

/** The button and its sheet. */
export function MakeUpAction({ plan, offer, title, today }: IMakeUpActionProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const label = t(makeUpActionKey(plan, offer.offered));
  return (
    <>
      <Button label={label} variant="outline" size="sm" onPress={() => setIsOpen(true)} accessibilityLabel={`${label}: ${title}`} />
      {isOpen ? (
        <BottomSheet visible title={title} onClose={() => setIsOpen(false)}>
          <MakeUpBody plan={plan} offer={offer} today={today} onDone={() => setIsOpen(false)} />
        </BottomSheet>
      ) : null}
    </>
  );
}

interface IMakeUpBodyProps {
  plan: Plan;
  offer: MakeUpOfferView;
  today: LocalDate;
  onDone: () => void;
}

/** The missed day with the habit's line, the one action, then the texts that speak of it. */
export function MakeUpBody({ plan, offer, today, onDone }: IMakeUpBodyProps) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const names = useDateNames();
  const setStore = usePracticeStore((s) => s.setStore);
  const evidence = useEvidence(offer.view.evidence, locale);
  const { offered, view, deeds, on, line } = offer;
  const { date } = offered;

  function record(messageKey: string, change: (p: Plan, s: Store) => Plan) {
    setStore((s) => updatePlan(s, plan.id, (p) => change(p, s)));
    onDone();
    toast({
      message: t(messageKey),
      actionLabel: t('practice.plan.undo'),
      onAction: () => setStore((s) => updatePlan(s, plan.id, (p) => unmarkMadeUp(p, date))),
    });
  }

  return (
    <>
      <Text variant="small" tone="muted">
        {shortDayTitle(date, names)}
      </Text>
      <Text variant="body">{line}</Text>
      {offered.kind === 'later' ? (
        <Button label={t('habitsHub.makeUp.later')} onPress={() => record('habitsHub.makeUp.laterDone', (p, s) => markMadeUp(s, p, date, { on, today }))} block />
      ) : (
        <DeedChoice deeds={deeds} onDone={(by) => record('habitsHub.makeUp.substituteDone', (p) => markReturned(p, date, { on, by, today }))} />
      )}
      <EvidenceList ids={view.evidence} byId={evidence.data} loading={evidence.isLoading} error={evidence.isError} size="heading" />
    </>
  );
}

/** One deed of the proposed ones, then «فعلته». None is chosen beforehand: the choice is the member's. */
export function DeedChoice({ deeds, onDone }: { deeds: readonly CatalogHabit[]; onDone: (key: string) => void }) {
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <View style={styles.choices}>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {deeds.map((deed) => (
          <CheckRow key={deed.key} radio title={pick(deed, 'title', locale)} checked={picked === deed.key} onPress={() => setPicked(deed.key)} />
        ))}
      </View>
      <Button label={MAKE_UP_TEXTS[locale].done} disabled={picked === null} onPress={() => (picked ? onDone(picked) : undefined)} block />
    </View>
  );
}

function madeUpKey({ by }: MadeUp): string {
  if (by === undefined) return 'habitsHub.makeUp.laterDone';
  return by === RIGHT_GIVEN ? 'habitsHub.peopleRights.given' : 'habitsHub.makeUp.substituteDone';
}

/** A day already answered, in the record: how, when and «تراجع». The deed's name shows for a return. */
export function MadeUpLine({ madeUp, date, onUndo }: { madeUp: MadeUp; date: LocalDate; onUndo?: () => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const shortDate = useShortDate();
  const habits = usePracticeCatalog(locale).data?.habits ?? [];
  const deed = habits.find((h) => h.key === madeUp.by);
  const details = [deed ? pick(deed, 'title', locale) : null, madeUp.on === date ? null : shortDate(madeUp.on)].filter(Boolean).join(' · ');
  return (
    <View style={styles.made}>
      <View style={styles.madeText}>
        <Text variant="small">{t(madeUpKey(madeUp))}</Text>
        {details ? (
          <Text variant="small" tone="muted">
            {details}
          </Text>
        ) : null}
      </View>
      {onUndo ? <Button label={t('practice.plan.undo')} variant="outline" size="sm" onPress={onUndo} /> : null}
    </View>
  );
}
