/**
 * Commitment rates (owner round 3, items 8 and 9):
 * - «نسبة الالتزام» per habit in «عاداتي» › «الإحصاء»: practice-core `commitmentRates` (the share of the habit's asked
 *   days with anything logged over the last {@link COMMITMENT_DAYS} full days, a heavy day counted as done), the same
 *   rule as the web.
 * - «عملك المعتاد يُكتب لك» (the hadith on sickness and travel): never right after «يومي ثقيل» or «عذر» is tapped. It
 *   shows the day after an excused or lightened day, and only when the member's commitment over the period before that
 *   day is above {@link USUAL_DEED_THRESHOLD} (60%).
 */

import {
  addDays,
  commitmentRates,
  isEbbOn,
  isExcused,
  meanCommitment,
  USUAL_DEED_THRESHOLD,
  type LocalDate,
  type Plan,
  type Store,
} from '@thekra/practice-core';

export { COMMITMENT_DAYS, commitmentRates, meanCommitment, planCommitment, USUAL_DEED_THRESHOLD, type CommitmentRate } from '@thekra/practice-core';

/** The 60% rule itself: a day with an excuse has passed and the commitment before it is above the threshold. */
export function usualDeedShown(excusedDayPassed: boolean, rate: number | null): boolean {
  return excusedDayPassed && rate !== null && rate > USUAL_DEED_THRESHOLD;
}

/** Yesterday was marked «عذر» or «يومي ثقيل». */
export function yesterdayExcused(store: Store, today: LocalDate): boolean {
  const yesterday = addDays(today, -1);
  return isExcused(store, yesterday) || store.plans.some((p) => isEbbOn(p, yesterday));
}

/**
 * Whether «ورد اليوم» shows «عملك المعتاد يُكتب لك» today: yesterday had an excuse, and the habits' mean commitment over
 * the {@link COMMITMENT_DAYS} days before yesterday is above 60%.
 */
export function showUsualDeed(store: Store, today: LocalDate, opts: { isPeriodicAct?: (plan: Plan) => boolean } = {}): boolean {
  if (!yesterdayExcused(store, today)) return false;
  const before = addDays(today, -1);
  return usualDeedShown(true, meanCommitment(commitmentRates(store, before, opts)));
}
