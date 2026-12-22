/**
 * A habit's completion and milestones (owner round 6, C-02b; docs/plan/2026-11-09-owner-round-6.md §2 «العادات»): the
 * percentage of the way to a made habit, and the milestone lines «تعدّيت أصعب فترة», «صنعت العادة» and the suggestion
 * «شارك تطورك مع الصحبة». Keys only; the clients own the words.
 *
 * Rules (from the ladder in `plan.ts`, research notes docs/research/anas-sheikh-akrim/4EkrbmmIlno-analysis.md §4):
 * - **Completion**: the days the member DID the habit (a day with something logged, from the progress start: the
 *   restart after a long archive; today counts) over `graduationDays` (66). It measures days done, not the
 *   habit's age (a habit missed 7 of 21 days is at 14 of 66, not 21). 100% only once the member marked the habit
 *   «راسخة»; before that it stops at 99%.
 * - **`hardest-passed` «تعدّيت أصعب فترة»**: the first hold of the ladder (`holdDays`, 28 days: «اثبت على البداية
 *   شهرًا قبل أي زيادة») kept with at least `hardestShare` of its asked days logged.
 * - **`habit-made` «صنعت العادة»**: the habit was marked «راسخة» (`establishedOn`), offered by `graduationReady`.
 * - **share** «شارك تطورك مع الصحبة»: suggested for `newsDays` days after a milestone (the client shows it
 *   only to a member of a circle).
 * - **Per-habit streak**: asked days in a row with something logged that counts (the «قضاء» rule of `streak.ts`), from
 *   the habit's progress start; excused days and days it does not ask pass through; today and a yesterday that can
 *   still be made up never break it.
 *
 * Pure.
 */
import { addDays, diffDays, type LocalDate } from './dates.js';
import { planAsksOn, type PlanDayOptions } from './agenda.js';
import { adherence, isEstablished, isPeopleRight, progressStart, type Plan } from './plan.js';
import { keptDays } from './limits.js';
import { countsOn, isUnanswered } from './streak.js';
import { runPerformed } from './habit-method.js';
import { lastMilestone, methodConfig } from './method-config.js';
import { isExcused, type Store } from './storage.js';

export type MilestoneKey = 'hardest-passed' | 'habit-made';
export const MILESTONE_KEYS: readonly MilestoneKey[] = ['hardest-passed', 'habit-made'];

export interface Milestone {
  key: MilestoneKey;
  /** The day it was reached. */
  on: LocalDate;
}

export interface HabitCompletion {
  /** Whole percent 0…100. */
  percent: number;
  /** Days since the progress start, pauses left out (the habit's age; the milestones use it). */
  keptDays: number;
  /** Days the member did the habit since the progress start (a method habit: performed days of its count). */
  doneDays: number;
  /** `graduationDays`; a method habit: its last milestone. */
  targetDays: number;
  established: boolean;
}

/** Days with something logged from the progress start to `today` (each day once). */
export function doneDays(plan: Plan, today: LocalDate): number {
  const start = progressStart(plan);
  let n = 0;
  for (const [d, v] of Object.entries(plan.log)) if (v > 0 && d >= start && d <= today) n++;
  return n;
}

/**
 * The completion of a habit. A method habit («منهجية الزلّات», round 9 م7) is measured by its milestones: the performed
 * days of its current count (`runPerformed`: a day under its «القدر الأدنى» is not performed) over the last milestone,
 * and it is made once past it; never by the 66 days of the older rule. Null for people's rights: they are not measured.
 */
export function habitCompletion(plan: Plan, today: LocalDate): HabitCompletion | null {
  if (isPeopleRight(plan)) return null;
  const kept = keptDays(plan, today);
  if (plan.method) {
    const target = lastMilestone();
    const performed = Math.min(runPerformed(plan, today), target);
    const made = performed >= target;
    return { percent: made ? 100 : Math.floor((performed / target) * 100), keptDays: kept, doneDays: performed, targetDays: target, established: made };
  }
  const { graduationDays } = methodConfig();
  const done = Math.min(doneDays(plan, today), graduationDays);
  const established = isEstablished(plan);
  const percent = established ? 100 : Math.min(99, Math.floor((done / graduationDays) * 100));
  return { percent, keptDays: kept, doneDays: done, targetDays: graduationDays, established };
}

/** The milestones reached by `today`, in the order they were reached; none for people's rights. */
export function habitMilestones(plan: Plan, today: LocalDate): Milestone[] {
  if (isPeopleRight(plan)) return [];
  const out: Milestone[] = [];
  const start = progressStart(plan);
  const { holdDays, hardestShare } = methodConfig();
  const holdEnd = addDays(start, holdDays - 1);
  // A method habit has its own milestones (`habit-method.ts`): no «تعدّيت أصعب فترة» from the older ladder.
  if (!plan.method && keptDays(plan, today) >= holdDays && holdEnd < today && adherence(plan, start, holdEnd) >= hardestShare) {
    out.push({ key: 'hardest-passed', on: addDays(holdEnd, 1) });
  }
  if (plan.establishedOn !== undefined && plan.establishedOn >= start && plan.establishedOn <= today) {
    out.push({ key: 'habit-made', on: plan.establishedOn });
  }
  return out.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0));
}

/** The milestone to celebrate now with «شارك تطورك مع الصحبة» (the latest within `newsDays` days), or null. */
export function shareSuggestion(plan: Plan, today: LocalDate): Milestone | null {
  const list = habitMilestones(plan, today);
  const latest = list[list.length - 1];
  return latest && diffDays(latest.on, today) < methodConfig().newsDays ? latest : null;
}

/** The habit's own run of kept asked days up to `today` (see the rules at the top); null for people's rights. */
export function habitStreak(
  store: Pick<Store, 'settings'>,
  plan: Plan,
  today: LocalDate,
  opts: PlanDayOptions = {},
): number | null {
  if (isPeopleRight(plan)) return null;
  const start = progressStart(plan);
  let count = 0;
  for (let d = today; d >= start; d = addDays(d, -1)) {
    if (!planAsksOn(plan, d, opts) || isExcused(store, d)) continue;
    if (countsOn(plan, d)) count++;
    else if (d !== today && !isUnanswered(plan, d, today)) break;
  }
  return count;
}
