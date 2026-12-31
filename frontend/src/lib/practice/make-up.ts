/**
 * What a missed habit still has: the catalog's rule and words for the plan, and practice-core's answer for this moment
 * (`dayToMakeUp`). The rules, their limits and the windows are practice-core's; nothing here counts days.
 */
import {
  addDays,
  dayToMakeUp,
  defaultMakeUpRule,
  isCustomPeriodic,
  isSlipsPlan,
  markMadeUp,
  reviewDayOf,
  type LocalDate,
  type MakeUpOffered,
  type MakeUpRule,
  type Plan,
  type PlanDayOptions,
  type PrayerTimesLookup,
  type Store,
} from '@thekra/practice-core';
import type { MakeUpLine, PracticeCatalog, PracticeHabit } from '@/lib/types/practice';
import { habitOf } from './plans';

/** «إلا من تاب وآمن وعمل عملًا صالحًا» (الفرقان 70): shown with the return after a sin only, never with a missed habit. */
export const SIN_RETURN_VERSE = '662eb1f1-5e96-45d6-90ad-cf087f94d294';

export interface MissedDay extends MakeUpLine {
  date: LocalDate;
  /** `later`: the day the act is entered on. `substitute`: the deeds proposed (habit keys), the first one first. */
  offered: (LaterOffer & { on: LocalDate }) | Extract<MakeUpOffered, { kind: 'substitute' }>;
  /** The texts that speak of making it up (public Quote ids). */
  evidence: readonly string[];
  /** Until when it may still be made up. Null: not open now, no limit, or a row that waits for the sheikh (its limit is never stated). */
  end: MakeUpEnd | null;
}

type LaterOffer = Extract<MakeUpOffered, { kind: 'later' }>;
/** A prayer that ends the time, or the last day it covers (`today`, or a later `date`). */
export type MakeUpEnd = { key: 'fajr' | 'dhuhr' | 'asr' | 'today' } | { key: 'date'; date: LocalDate };
const END_PRAYERS = { 'next-fajr': 'fajr', 'next-dhuhr': 'dhuhr', asr: 'asr' } as const;

export interface MissedDayInput {
  store: Store;
  catalog: PracticeCatalog | undefined;
  habits: ReadonlyMap<string, PracticeHabit>;
  planDays: PlanDayOptions;
  today: LocalDate;
  time: string;
  prayerTimesOn: PrayerTimesLookup;
}

/**
 * The day an act of `offered` can be entered on: today while its time is open, else the latest day inside the window that
 * practice-core accepts (a fast is never entered on a forbidden day, nor counted twice). Null: it cannot be entered.
 */
function entryDay(store: Store, plan: Plan, offered: LaterOffer, today: LocalDate): LocalDate | null {
  const last = offered.isOpen || offered.window.lastDay > today ? today : offered.window.lastDay;
  const first = offered.isOpen ? today : offered.window.from.date;
  for (let on = last; on >= first; on = addDays(on, -1)) {
    try {
      markMadeUp(store, plan, offered.date, { on, today });
      return on;
    } catch {
      // This day does not take the act: try the one before it.
    }
  }
  return null;
}

function endOf(rule: MakeUpRule, offered: LaterOffer, today: LocalDate): MakeUpEnd | null {
  if (!offered.isOpen || rule.kind !== 'later') return null;
  if ('event' in rule.until && rule.until.event in END_PRAYERS) return { key: END_PRAYERS[rule.until.event as keyof typeof END_PRAYERS] };
  const { lastDay } = offered.window;
  return lastDay === today ? { key: 'today' } : { key: 'date', date: lastDay };
}

/** What the plan's last missed day still has, with its words; null when nothing is missed, or before the catalog arrives. */
export function missedDayOf(plan: Plan, input: MissedDayInput): MissedDay | null {
  const { store, catalog, habits, planDays, today, time, prayerTimesOn } = input;
  if (!catalog) return null;
  const makeup = habitOf(plan, habits)?.makeup;
  const rule = makeup ?? defaultMakeUpRule(plan);
  const offered = dayToMakeUp(store, plan, rule, { date: today, time }, { ...planDays, prayerTimesOn, reviewDay: reviewDayOf(store) });
  if (!offered) return null;
  const line = makeup ?? (isSlipsPlan(plan) ? catalog.sinReturns : isCustomPeriodic(plan) ? catalog.customMakeUp?.periodic : catalog.customMakeUp?.habit);
  const words = {
    date: offered.date,
    lineAr: line?.lineAr ?? '',
    lineEn: line?.lineEn ?? '',
    evidence: makeup?.evidence ?? [],
    end: null,
  };
  if (offered.kind === 'later') {
    const on = entryDay(store, plan, offered, today);
    return on === null ? null : { ...words, offered: { ...offered, on }, end: makeup?.suggested ? null : endOf(rule, offered, today) };
  }
  const substitutes = offered.substitutes.length > 0 ? offered.substitutes : (catalog.sinReturns?.choices ?? []);
  return substitutes.length === 0 ? null : { ...words, offered: { ...offered, substitutes } };
}
