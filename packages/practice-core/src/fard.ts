/**
 * «الفرائض» (owner round 5, F-05 a; docs/plan/2026-11-07-owner-round-5.md §3): opt-in rows for the five obligatory
 * prayers at the top of «ورد اليوم». Per day and prayer the member marks «في أول وقتها» (`early`, added 2026-12),
 * «في وقتها» (`onTime`) or «قضاء» (`qada`), or leaves it empty. `early` is a kind of «في وقتها»: every count of prayers
 * made within their time adds the two. Marks from before `early` existed stay `onTime` («في وقتها»).
 *
 * - Not a habit: the marks are not plans, so they are outside the limit of 3 young habits (`limits.ts`), the streak
 *   (`streak.ts`), adherence, the weekly review and the habit reminders. Only {@link fardStats} reads them.
 * - The switch is `Store.settings.fardTracking` (synced; off by default). Turning it off keeps the marks.
 * - The marks are `Store.fard` and sync item by item (sync contract «Round 5»): last writer wins per (date, prayer) by
 *   `updatedAt`; clearing a mark is a write of `status: null`, so it reaches the other devices too.
 * - No wording of blame anywhere: an empty prayer is just empty («لم تسجَّل»), never «فاتتك».
 *
 * Pure; inputs are never mutated.
 */
import { isIsoTime, isValidDate, isoMillis, nowIso, addDays, type IsoTime, type LocalDate } from './dates.js';
import { PRAYERS, type Prayer } from './prayer.js';
import type { Store } from './storage.js';

/** The five prayers in their order (the same keys as prayer times). */
export const FARD_PRAYERS: readonly Prayer[] = PRAYERS;
export type FardPrayer = Prayer;

/** «في أول وقتها» / «في وقتها» / «قضاء», in the order the rows show them. */
export const FARD_STATUSES = ['early', 'onTime', 'qada'] as const;
export type FardStatus = (typeof FARD_STATUSES)[number];

/** True for the two marks of a prayer made within its time («في أول وقتها» or «في وقتها»). */
export function isWithinTime(status: FardStatus | null): boolean {
  return status === 'early' || status === 'onTime';
}

/** Days {@link fardStats} looks back over by default. */
export const FARD_STATS_DAYS = 30;

/**
 * Hastening to the start of the time (owner, 2026-12-19): Taha 20:84 «وَعَجِلْتُ إِلَيْكَ رَبِّ لِتَرْضَىٰ», which the
 * salaf took as proof that the prayer at the start of its time is better (Ibn al-Qayyim, مدارج السالكين, منزلة القلق, from
 * Ibn Taymiyya), and al-Mu'minun 23:61 «أُولَٰئِكَ يُسَارِعُونَ فِي الْخَيْرَاتِ وَهُمْ لَهَا سَابِقُونَ». Public Quote ids
 * read through the API; the celebration of «أول وقتها» shows one of them in turn.
 */
const TAHA_20_84 = 'd3f5db60-59e3-4bd9-abc0-6dd385e9abaf';
export const FARD_EARLY_VERSES: readonly string[] = [TAHA_20_84, 'ba6f99f9-4830-4644-ba9b-cba006d3cd1a'];

/** The verse shown when this prayer of this day is marked «أول وقتها»: the two verses take turns by prayer and day. */
export function fardEarlyVerseOf(prayer: FardPrayer, date: LocalDate): string {
  const day = Number(date.slice(8, 10));
  const index = (FARD_PRAYERS.indexOf(prayer) + day) % FARD_EARLY_VERSES.length;
  return FARD_EARLY_VERSES[index] as string;
}

/**
 * Evidence for «الفرائض» (round 5, F-05 a): public Quote ids checked on production 2026-11-07, read through the API.
 * On time: Bukhari 527 «الصلاة على وقتها», an-Nisa 4:103. Making up: Anas «من نسي صلاة فليصلها إذا ذكرها»
 * (HadeethEnc), Muslim 684. Then Taha 20:84 for the start of the time (2026-12-19). For the sheikh's review.
 */
export const FARD_EVIDENCE: readonly string[] = [
  '5671bf91-6335-49b4-9011-61c74dd1c460',
  'a48122ef-ad7a-430e-86ab-d1691ec94ead',
  'c26d3591-d64b-4c90-88be-f35fe1597904',
  '017fb373-6442-4411-b0f7-48da23684841',
  TAHA_20_84,
];

/** One prayer of one day. `status: null` is a cleared mark (kept so the clearing syncs). */
export interface FardMark {
  date: LocalDate;
  prayer: FardPrayer;
  status: FardStatus | null;
  /** ISO time of the edit: the last-writer-wins version. */
  updatedAt: IsoTime;
}

/** Labels shared by both clients. */
export const FARD_LABELS = {
  ar: {
    title: 'الفرائض',
    early: 'في أول وقتها',
    onTime: 'في وقتها',
    qada: 'قضاء',
    prayers: { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' } as Record<FardPrayer, string>,
  },
  en: {
    title: 'Obligatory prayers',
    early: 'At the start of its time',
    onTime: 'Within its time',
    qada: 'Made up (qaḍāʾ)',
    prayers: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' } as Record<FardPrayer, string>,
  },
} as const;

export function isFardPrayer(value: unknown): value is FardPrayer {
  return typeof value === 'string' && (FARD_PRAYERS as readonly string[]).includes(value);
}

export function isFardStatus(value: unknown): value is FardStatus {
  return typeof value === 'string' && (FARD_STATUSES as readonly string[]).includes(value);
}

/** The id of a mark in sync bookkeeping: `${date}|${prayer}`. */
export function fardKey(date: LocalDate, prayer: FardPrayer): string {
  return `${date}|${prayer}`;
}

/** Orders two versions of one mark: > 0 when `a` wins. Later `updatedAt`; then a cleared mark; then `qada` > `onTime` > `early`. */
export function compareFardMarks(a: Pick<FardMark, 'status' | 'updatedAt'>, b: Pick<FardMark, 'status' | 'updatedAt'>): number {
  const ta = isoMillis(a.updatedAt);
  const tb = isoMillis(b.updatedAt);
  if (ta !== tb) return ta > tb ? 1 : -1;
  if ((a.status === null) !== (b.status === null)) return a.status === null ? 1 : -1;
  const ca = a.status ?? '';
  const cb = b.status ?? '';
  return ca === cb ? 0 : ca > cb ? 1 : -1;
}

function byDayThenPrayer(a: FardMark, b: FardMark): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return FARD_PRAYERS.indexOf(a.prayer) - FARD_PRAYERS.indexOf(b.prayer);
}

/** Valid marks from untrusted input, one per (date, prayer) (the winning version), sorted by day then prayer. Never throws. */
export function parseFardMarks(raw: unknown): FardMark[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, FardMark>();
  for (const item of raw) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
    const r = item as Record<string, unknown>;
    if (!isValidDate(r.date) || !isFardPrayer(r.prayer) || !isIsoTime(r.updatedAt)) continue;
    if (r.status !== null && !isFardStatus(r.status)) continue;
    const mark: FardMark = { date: r.date, prayer: r.prayer, status: r.status as FardStatus | null, updatedAt: r.updatedAt };
    const key = fardKey(mark.date, mark.prayer);
    const prev = byKey.get(key);
    if (!prev || compareFardMarks(mark, prev) > 0) byKey.set(key, mark);
  }
  return [...byKey.values()].sort(byDayThenPrayer);
}

/** True when «الفرائض» is switched on for this member. */
export function fardEnabled(store: Pick<Store, 'settings'>): boolean {
  return store.settings.fardTracking === true;
}

/** The marks of one day: every prayer, `null` when empty or cleared. */
export function fardOn(store: Pick<Store, 'fard'>, date: LocalDate): Record<FardPrayer, FardStatus | null> {
  const out = { fajr: null, dhuhr: null, asr: null, maghrib: null, isha: null } as Record<FardPrayer, FardStatus | null>;
  for (const m of store.fard ?? []) if (m.date === date) out[m.prayer] = m.status;
  return out;
}

/** Marks of one prayer looked at by {@link missesEarly}, and the days back they are looked for. */
export const EARLY_MISS_MARKS = 3;
export const EARLY_MISS_LOOKBACK_DAYS = 14;

/**
 * True when the member has kept marking this prayer but not at the start of its time lately: its last
 * {@link EARLY_MISS_MARKS} marks before `date` (within {@link EARLY_MISS_LOOKBACK_DAYS} days) are all «في وقتها» or
 * «قضاء». Fewer marks than that (a prayer not tracked) is false: nothing is known, so nothing is reminded.
 */
export function missesEarly(store: Pick<Store, 'fard'>, prayer: FardPrayer, date: LocalDate): boolean {
  const from = addDays(date, -EARLY_MISS_LOOKBACK_DAYS);
  const recent = (store.fard ?? [])
    .filter((m) => m.prayer === prayer && m.status !== null && m.date < date && m.date >= from)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, EARLY_MISS_MARKS);
  return recent.length === EARLY_MISS_MARKS && recent.every((m) => m.status !== 'early');
}

/** A mark may be set for today or any earlier day (never a future day). */
export function canMarkFard(date: LocalDate, today: LocalDate): boolean {
  return isValidDate(date) && isValidDate(today) && date <= today;
}

/**
 * Sets (or clears, with `null`) one prayer of one day and stamps `updatedAt = now`. Writing the same status again
 * changes nothing (no new version to sync). Throws on an invalid date, prayer or status, or a future day.
 */
export function setFard(
  store: Store,
  input: { date: LocalDate; prayer: FardPrayer; status: FardStatus | null; today: LocalDate },
  now: IsoTime = nowIso(),
): Store {
  if (!canMarkFard(input.date, input.today)) throw new RangeError('This day cannot be marked');
  if (!isFardPrayer(input.prayer)) throw new RangeError('Invalid prayer');
  if (input.status !== null && !isFardStatus(input.status)) throw new RangeError('Invalid status');
  const marks = store.fard ?? [];
  const existing = marks.find((m) => m.date === input.date && m.prayer === input.prayer);
  if (existing ? existing.status === input.status : input.status === null) return store;
  // Never older than the stored version (a device whose clock is behind still wins over its own last edit).
  const at = existing && isoMillis(existing.updatedAt) >= isoMillis(now) ? new Date(isoMillis(existing.updatedAt) + 1).toISOString() : now;
  const next: FardMark = { date: input.date, prayer: input.prayer, status: input.status, updatedAt: at };
  const rest = marks.filter((m) => !(m.date === input.date && m.prayer === input.prayer));
  return { ...store, fard: [...rest, next].sort(byDayThenPrayer) };
}

export interface FardStats {
  /** Days in the window (`today` included). */
  days: number;
  /** Days with at least one prayer marked. */
  markedDays: number;
  /** Days with all five prayers made within their time («في أول وقتها» or «في وقتها»). */
  allOnTimeDays: number;
  /** Prayers marked «في أول وقتها». */
  early: number;
  /** Prayers marked «في وقتها» (without «في أول وقتها»). */
  onTime: number;
  /** Prayers marked «قضاء». */
  qada: number;
  /** Per prayer: how often each status was marked. */
  perPrayer: Record<FardPrayer, Record<FardStatus, number>>;
}

/**
 * «الفرائض» in «سجلّي»: counts over the `days` days ending on `today` (today included: a mark made today is final).
 * Counts only, no streak and no percentage of «missed» prayers.
 */
export function fardStats(store: Pick<Store, 'fard'>, today: LocalDate, days: number = FARD_STATS_DAYS): FardStats {
  const from = addDays(today, -(Math.max(1, Math.trunc(days)) - 1));
  const perPrayer = Object.fromEntries(FARD_PRAYERS.map((p) => [p, { early: 0, onTime: 0, qada: 0 }])) as FardStats['perPrayer'];
  const totals: Record<FardStatus, number> = { early: 0, onTime: 0, qada: 0 };
  const byDay = new Map<LocalDate, FardMark[]>();
  for (const m of store.fard ?? []) {
    if (m.date < from || m.date > today || m.status === null) continue;
    totals[m.status]++;
    perPrayer[m.prayer][m.status]++;
    byDay.set(m.date, [...(byDay.get(m.date) ?? []), m]);
  }
  let allOnTimeDays = 0;
  for (const list of byDay.values()) if (list.length === FARD_PRAYERS.length && list.every((m) => isWithinTime(m.status))) allOnTimeDays++;
  return { days: Math.max(1, Math.trunc(days)), markedDays: byDay.size, allOnTimeDays, ...totals, perPrayer };
}
