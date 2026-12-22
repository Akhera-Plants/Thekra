/**
 * «حال يومي» (owner round 6, C-01r; docs/plan/2026-11-09-owner-round-6.md §2): one list instead of the round-5 toggles
 * «يومي ثقيل» / «عذر (مرض أو سفر)». The member picks how the day is:
 *
 * | State | Arabic | Excused (no streak break, no reminders) | Asks the habit's «القدر الأدنى» |
 * | --- | --- | --- | --- |
 * | `normal` | يوم عادي | no | no |
 * | `sick` | مرض شديد | yes | yes |
 * | `busy` | انشغالات طارئة | no (anything logged completes the day, like «يومي ثقيل») | yes |
 * | `travel` | سفر | yes | yes |
 * | `shari` | مانع شرعي (كالحيض) | yes | yes |
 *
 * `shari` is offered to women only ({@link dayStatesFor}, `settings.gender`). The reason of an excused day (`sick`,
 * `travel`, `shari`) never leaves the device, whichever it is (2026-12-22): the server gets the date in `excusedDays` and
 * never the entry ({@link withoutPrivateReasons}). Were illness and travel sent, a day without a reason would say `shari`
 * by itself. Another device therefore sees «يوم عذر» with no state.
 *
 * Data (synced with the settings record, sync contract «Round 6»):
 * - `settings.dayStates`: the hard days and their state, ascending, at most {@link MAX_EXCUSED_DAYS}; only `busy` travels.
 * - `settings.excusedDays`: every excused day, whatever its reason.
 * - `busy` on today also starts the plans' one-day ebb («يومي ثقيل», `Plan.ebb`), so older clients ask the minimum.
 *
 * Old data stays readable: an excused day without a state reads as `sick` with `legacy: true` (the old «عذر (مرض أو
 * سفر)»: the client may say «مرض أو سفر»); a day with a plan ebb and no state reads as `busy` with `legacy: true`.
 *
 * Wording is the clients' (calm: «سامح نفسك اليوم…» for habits; firm and kind for «تخفّف», never «سامح نفسك» on a slip).
 * Pure; the store is never changed.
 */
import { addDays, isValidDate, nowIso, type IsoTime, type LocalDate } from './dates.js';
import { endEbb, isEbbOn, isPaused, minimumOf, requiredOn, startEbb, type Plan } from './plan.js';
import {
  canExcuse,
  cleanExcusedDays,
  EXCUSE_WINDOW_DAYS,
  excuseKeepFrom,
  isExcused,
  MAX_EXCUSED_DAYS,
  updatePlan,
  updateSettings,
  type Settings,
  type Store,
} from './storage.js';

/** `shari` (owner 2026-12-21, «منهجية الزلّات»): a legal bar such as menstruation, excused like illness and travel. */
export const DAY_STATES = ['normal', 'sick', 'busy', 'travel', 'shari'] as const;
export type DayState = (typeof DAY_STATES)[number];
/** A state that is stored (every state but `normal`). */
export type HardDayState = Exclude<DayState, 'normal'>;
export const HARD_DAY_STATES: readonly HardDayState[] = ['sick', 'busy', 'travel', 'shari'];

/** The states «حال يومي» offers this member: `shari` to a woman only; not asked yet, or a man: the other four. */
export function dayStatesFor(settings: Pick<Settings, 'gender'>): DayState[] {
  return DAY_STATES.filter((state) => state !== 'shari' || settings.gender === 'female');
}

export interface DayStateEntry {
  date: LocalDate;
  state: HardDayState;
}

/** What each state implies (see the table at the top). */
export const DAY_STATE_INFO: Readonly<Record<DayState, { excused: boolean; minimum: boolean }>> = {
  normal: { excused: false, minimum: false },
  sick: { excused: true, minimum: true },
  busy: { excused: false, minimum: true },
  travel: { excused: true, minimum: true },
  shari: { excused: true, minimum: true },
};

export function isDayState(value: unknown): value is DayState {
  return typeof value === 'string' && (DAY_STATES as readonly string[]).includes(value);
}

export function isHardDayState(value: unknown): value is HardDayState {
  return typeof value === 'string' && (HARD_DAY_STATES as readonly string[]).includes(value);
}

/** Valid entries, one per date (the later one in the list wins), ascending, the newest {@link MAX_EXCUSED_DAYS}. Never throws. */
export function parseDayStates(raw: unknown): DayStateEntry[] {
  if (!Array.isArray(raw)) return [];
  const byDate = new Map<LocalDate, HardDayState>();
  for (const item of raw) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
    const r = item as Record<string, unknown>;
    if (!isValidDate(r.date) || !isHardDayState(r.state)) continue;
    byDate.set(r.date, r.state);
  }
  const out = [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, state]) => ({ date, state }));
  return out.slice(Math.max(0, out.length - MAX_EXCUSED_DAYS));
}

/** The server's check of a sent list: at most {@link MAX_EXCUSED_DAYS} `{date, state}`, ascending and unique. */
export function validateDayStates(raw: unknown): string | null {
  if (!Array.isArray(raw)) return 'dayStates must be an array';
  if (raw.length > MAX_EXCUSED_DAYS) return `dayStates must hold at most ${MAX_EXCUSED_DAYS} days`;
  let last = '';
  for (const item of raw) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return 'dayStates entries must be {date, state}';
    const r = item as Record<string, unknown>;
    if (!isValidDate(r.date)) return 'dayStates date must be YYYY-MM-DD';
    if (!isHardDayState(r.state)) return `dayStates state must be one of ${HARD_DAY_STATES.join(', ')}`;
    if (r.date <= last) return 'dayStates dates must be ascending and unique';
    last = r.date;
  }
  return null;
}

/** The entries that may leave the device: `busy` only. An excused day goes as a date in `excusedDays`, its reason stays. */
export function withoutPrivateReasons(list: readonly DayStateEntry[]): DayStateEntry[] {
  return list.filter((e) => !DAY_STATE_INFO[e.state].excused);
}

/** Copies in the canonical field order (Postgres `jsonb` reorders object keys). */
export function cloneDayStates(list: readonly DayStateEntry[]): DayStateEntry[] {
  return list.map((e) => ({ date: e.date, state: e.state }));
}

export interface DayStateView {
  state: DayState;
  /** No streak break, no reminders (`sick`, `travel`). */
  excused: boolean;
  /** The habits ask their «القدر الأدنى». */
  minimum: boolean;
  /**
   * No stored state: an «عذر» day (read as `sick`: round-5 data, or a day excused on another device whose reason stayed
   * there) or a «يومي ثقيل» ebb (`busy`). Show an excused one as «يوم عذر» only: its reason is not known here.
   */
  legacy: boolean;
}

/** How `date` stands. */
export function dayStateOn(store: Pick<Store, 'settings' | 'plans'>, date: LocalDate): DayStateView {
  const entry = store.settings.dayStates?.find((e) => e.date === date);
  if (entry) return { state: entry.state, ...DAY_STATE_INFO[entry.state], legacy: false };
  if (isExcused(store, date)) return { state: 'sick', ...DAY_STATE_INFO.sick, legacy: true };
  if (store.plans.some((p) => isEbbOn(p, date))) return { state: 'busy', ...DAY_STATE_INFO.busy, legacy: true };
  return { state: 'normal', ...DAY_STATE_INFO.normal, legacy: false };
}

/** True when `date` asks only the minimum of each habit (a hard state, or an old «يومي ثقيل»). */
export function isHardDay(store: Pick<Store, 'settings' | 'plans'>, date: LocalDate): boolean {
  return dayStateOn(store, date).minimum;
}

/**
 * The heavy days from `from` to `to` (inclusive), ascending: «انشغالات طارئة» (`busy`), or an old «يومي ثقيل» ebb read
 * as `busy`. The excused days (`sick`, `travel`, «عذر») are not among them. «نسبة الالتزام» counts these days as done,
 * and «سجلّي» marks them.
 */
export function heavyDaysIn(store: Pick<Store, 'settings' | 'plans'>, from: LocalDate, to: LocalDate): LocalDate[] {
  const candidates = new Set<LocalDate>();
  for (const e of store.settings.dayStates ?? []) if (e.state === 'busy') candidates.add(e.date);
  for (const p of store.plans) if (p.ebb) candidates.add(p.ebb.since);
  return [...candidates].filter((d) => d >= from && d <= to && dayStateOn(store, d).state === 'busy').sort();
}

/**
 * The amount a plan asks on `date` with the day's state: on a hard day its «القدر الأدنى» (`minimumOf`, never more
 * than the day's own amount), else `requiredOn`.
 */
export function requiredOnDay(store: Pick<Store, 'settings' | 'plans'>, plan: Plan, date: LocalDate): number {
  const required = requiredOn(plan, date);
  return isHardDay(store, date) ? Math.min(required, minimumOf(plan)) : required;
}

/**
 * Deeds a day of a legal bar (`shari`, such as menstruation) does not ask (round 9, م6): prayer and fasting, and the
 * count of a prayer's wandering heart. The Quran is left as it is until the sheikh decides (د2).
 */
export const SHARI_BARRED_DEEDS: readonly string[] = ['nawafil', 'siyam', 'salat-fi-jamaah', 'adab-salah'];

/**
 * True when `date` is a day of a legal bar and the plan is one of the acts it bars ({@link SHARI_BARRED_DEEDS}): the day
 * does not ask it, shows it nowhere and never counts it as missed.
 */
export function isBarredOnDay(store: Pick<Store, 'settings'>, plan: Pick<Plan, 'deedSlug'>, date: LocalDate): boolean {
  if (!SHARI_BARRED_DEEDS.includes(plan.deedSlug)) return false;
  return store.settings.dayStates?.some((e) => e.date === date && e.state === 'shari') ?? false;
}

/**
 * Sets the state of `date` (today or up to {@link EXCUSE_WINDOW_DAYS} days back; throws otherwise). Keeps
 * `excusedDays` in step (`sick` / `travel` in, others out) and, for today, the plans' one-day ebb (`busy` starts it on
 * every unpaused plan; any other state ends an ebb of that day). Days before `excuseKeepFrom` are dropped on the way:
 * a day a habit's running count still reads is kept.
 */
export function setDayState(store: Store, date: LocalDate, state: DayState, today: LocalDate, now: IsoTime = nowIso()): Store {
  if (!canExcuse(date, today)) throw new RangeError('This day cannot be set');
  if (!isDayState(state)) throw new RangeError('Invalid day state');
  const keepFrom = excuseKeepFrom(store, today);
  const entries = (store.settings.dayStates ?? []).filter((e) => e.date !== date && e.date >= keepFrom);
  if (state !== 'normal') entries.push({ date, state });
  const excused = (store.settings.excusedDays ?? []).filter((d) => d !== date && d >= keepFrom);
  if (DAY_STATE_INFO[state].excused) excused.push(date);
  let next = updateSettings(store, { dayStates: parseDayStates(entries), excusedDays: cleanExcusedDays(excused) }, now);
  for (const plan of next.plans) {
    if (state === 'busy' && date === today && !isPaused(plan) && !isEbbOn(plan, date)) {
      next = updatePlan(next, plan.id, (p) => startEbb(p, date, now), now);
    } else if (state !== 'busy' && isEbbOn(plan, date)) {
      next = updatePlan(next, plan.id, (p) => endEbb(p, now), now);
    }
  }
  return next;
}
