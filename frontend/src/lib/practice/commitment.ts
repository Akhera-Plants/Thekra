/**
 * The weekly commitment bars of a habit page (owner round 3, item 9), on top of practice-core `adherence`: the share of
 * a habit's target days with anything logged, a heavy day counted as done like «نسبة الالتزام» in «سجلّي»
 * (practice-core `heavyDaysIn`). «عملك المعتاد يُكتب لك» now comes from practice-core `usualDeedDue` through
 * `heartSlot` (round 5), the same rule as the app. Pure.
 */
import {
  addDays,
  adherence,
  diffDays,
  isPeopleRight,
  type LocalDate,
  type Plan,
  type PlanDueOptions,
} from '@thekra/practice-core';

/** One bar of the chart: a seven-day window ending on `to`; `ratio` is null before the habit existed. */
export interface CommitmentBar {
  from: LocalDate;
  to: LocalDate;
  /** 0…1, or null when the whole window is before the habit's first day. */
  ratio: number | null;
}

/** Bars in the commitment chart (eight weeks). */
export const COMMITMENT_WEEKS = 8;

/**
 * The habit's weekly commitment, oldest first, the last window ending today. `heavyDays` count as done; `schedule`
 * names the days the habit asks (practice-core `planScheduleIn`: the catalog rule and the Hijri offset).
 */
export function weeklyCommitment(
  plan: Plan,
  today: LocalDate,
  heavyDays: readonly LocalDate[] = [],
  schedule: PlanDueOptions = {},
  weeks: number = COMMITMENT_WEEKS,
): CommitmentBar[] {
  const bars: CommitmentBar[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const to = addDays(today, -7 * i);
    const from = addDays(to, -6);
    bars.push({ from, to, ratio: to < plan.createdOn ? null : adherence(plan, from, to, heavyDays, schedule) });
  }
  return bars;
}

/**
 * The chart has something to say once one whole week has passed since the habit began; before that its bars would all
 * be «قبل أن تبدأ» or one partial 0% (round 9, و11), so the habit page leaves it out. People's rights have no share at all.
 */
export function hasFullWeek(plan: Pick<Plan, 'createdOn' | 'unit' | 'deedSlug'>, today: LocalDate): boolean {
  return !isPeopleRight(plan) && diffDays(plan.createdOn, today) >= 6;
}
