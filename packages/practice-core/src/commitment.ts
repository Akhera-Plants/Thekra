/**
 * Commitment rates (owner round 3, items 8 and 9) and the condition of «عملك المعتاد يُكتب لك», moved here from the
 * clients in round 5 so the web and the app decide the same way (F-35 a, A-01 a). Pure.
 *
 * - «نسبة الالتزام» per habit: the share of the habit's asked days with anything logged over the
 *   {@link COMMITMENT_DAYS} full days before a day (that day is still open, so it is left out): `adherence`. A heavy
 *   day («انشغالات طارئة», or an old «يومي ثقيل»; `heavyDaysIn`) counts as done even without a log (owner, 2026-12-19,
 *   after beta notes); an excused day («عذر»: sick, travel) does not change. A habit younger than the window
 *   counts from its first day; a habit started that day has no rate yet. Graduation and «زِد خطوة» keep plain
 *   `adherence`: neither shows a number on screen.
 * - «عملك المعتاد يُكتب لك» (the hadith on sickness and travel): never right after «عذر» is tapped. It is due the day
 *   after a day of illness or travel only (round 9: not after a legal bar nor a busy day), and only when the member's
 *   mean commitment over the {@link COMMITMENT_DAYS} days before that day is above {@link USUAL_DEED_THRESHOLD} (60%).
 *
 * The two clients had drifted before the move: the app measured the 30 days before the excused day and counted a
 * heavy day when any habit was lightened; the web measured the 30 days before today (the excused day included) and
 * needed every habit lightened. Core keeps the app's rule, which matches the owner's words («over the period» before
 * the excused day; a heavy day is lightened habits).
 */
import { addDays } from './dates.js';
import { heavyDaysIn } from './day-state.js';
import { adherence, isPaused, type Plan, type PlanDueOptions } from './plan.js';
import { planScheduleIn, type PlanDayOptions } from './agenda.js';
import type { Store } from './storage.js';
import { withCustomPeriodic } from './periodic.js';
import type { LocalDate } from './dates.js';

export const COMMITMENT_DAYS = 30;
/** «عملك المعتاد يُكتب لك» needs a commitment above this share. */
export const USUAL_DEED_THRESHOLD = 0.6;

export interface CommitmentRate {
  planId: string;
  /** 0…1 */
  rate: number;
  /** Whole percent, 0…100 (Western digits on screen). */
  percent: number;
}

export interface CommitmentOptions extends PlanDayOptions {
  /** True for a periodic act (a reminder, not a habit): left out. */
  isPeriodicAct?: (plan: Plan) => boolean;
  days?: number;
}

/**
 * The rate of one plan over the `days` full days before `today` (null when the plan started today or later).
 * `heavyDays` count as done ({@link commitmentRates} passes `heavyDaysIn`); `schedule` names the days the plan asks
 * ({@link commitmentRates} passes `planScheduleIn`: the catalog rule and the Hijri offset).
 */
export function planCommitment(
  plan: Plan,
  today: LocalDate,
  days = COMMITMENT_DAYS,
  heavyDays: readonly LocalDate[] = [],
  schedule: PlanDueOptions = {},
): number | null {
  const to = addDays(today, -1);
  if (plan.createdOn > to) return null;
  return adherence(plan, addDays(today, -days), to, heavyDays, schedule);
}

/** Each live habit's rate, in the store's order, heavy days counted as done. Paused habits and periodic acts are left out. */
export function commitmentRates(store: Pick<Store, 'plans' | 'settings'>, today: LocalDate, opts: CommitmentOptions = {}): CommitmentRate[] {
  const days = opts.days ?? COMMITMENT_DAYS;
  const heavy = heavyDaysIn(store, addDays(today, -days), addDays(today, -1));
  const rows: CommitmentRate[] = [];
  for (const plan of store.plans) {
    if (isPaused(plan) || withCustomPeriodic(opts.isPeriodicAct)(plan)) continue;
    const rate = planCommitment(plan, today, days, heavy, planScheduleIn(store, plan, opts));
    if (rate === null) continue;
    rows.push({ planId: plan.id, rate, percent: Math.round(rate * 100) });
  }
  return rows;
}

/** The mean of the rates, or null without any. */
export function meanCommitment(rates: readonly CommitmentRate[]): number | null {
  if (rates.length === 0) return null;
  return rates.reduce((sum, r) => sum + r.rate, 0) / rates.length;
}

/**
 * `'excused'` when the day before `today` was a day of illness or travel: its state `sick` or `travel`. The hadith
 * (Bukhari 2996) names illness and travel only (round 9, م2 and م3): a day of a legal bar (`shari`), a busy day and an old
 * «يومي ثقيل» give null, and so does an excused day whose reason this device does not know (it may be a `shari` day of
 * another device, `withoutPrivateReasons`).
 */
export function excuseOfYesterday(store: Pick<Store, 'plans' | 'settings'>, today: LocalDate): 'excused' | null {
  const yesterday = addDays(today, -1);
  const entry = store.settings.dayStates?.find((e) => e.date === yesterday);
  return entry?.state === 'sick' || entry?.state === 'travel' ? 'excused' : null;
}

/**
 * «عملك المعتاد يُكتب لك» is due today: yesterday was a day of illness or travel ({@link excuseOfYesterday}) and the
 * habits' mean commitment over the {@link COMMITMENT_DAYS} days before yesterday is above {@link USUAL_DEED_THRESHOLD}.
 */
export function usualDeedDue(store: Pick<Store, 'plans' | 'settings'>, today: LocalDate, opts: CommitmentOptions = {}): boolean {
  if (excuseOfYesterday(store, today) === null) return false;
  const rate = meanCommitment(commitmentRates(store, addDays(today, -1), opts));
  return rate !== null && rate > USUAL_DEED_THRESHOLD;
}
