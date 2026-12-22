/**
 * Incremental sync with `POST /v1/me/practice/sync` (docs/plan/2026-10-practice-sync-contract.md §3–4).
 *
 * `localChanges` builds the request's `changes`; `applyServerChanges` merges a response (or a GET body) with the
 * same rules as the server:
 *
 * | Kind | Rule |
 * | --- | --- |
 * | plan, relative, settings | last writer wins by `clientUpdatedAt` (a plan's «حلقة العادة» `loops` are part of the plan); a tombstone carries one too and wins only when newer. Equal times: a tombstone beats a live record, then the larger canonical JSON wins (so every replica picks the same) |
 * | log (plan, date) | the later correction wins (`correctedAt`, absent = oldest); at the same correction the larger amount: plain logging never goes down (`mergeLogEntry`) |
 * | contact (relative, date) | union; `deleted: true` removes it; a later non-deleted write restores it. A local change not yet pushed is kept (it is the later write) |
 * | fard (date, prayer) | last writer wins by `clientUpdatedAt`; equal times: a cleared mark (`status: null`), then the larger status (`compareFardMarks`) |
 * | reflection (plan, date) | round 6: last writer wins by `clientUpdatedAt`; equal times: the larger canonical content (`compareReflections`) |
 * | qadaLog (date, prayer) | round 6: last writer wins by `clientUpdatedAt`; equal times: the larger count (`compareQadaLogs`) |
 * | read (quoteId) | round 6: last writer wins by `clientUpdatedAt`; equal times: unread (`compareReadMarks`) |
 *
 * Pending detection compares versions, not clocks: `store.sync.acked` remembers the version of each item the server
 * holds (an item is acked when the server returns exactly the local version). A device with a wrong clock still
 * syncs every edit, and a large first sync can go out in several requests (`maxItems`).
 *
 * Sin programs never appear here: every body is built field by field from plans, relatives and settings.
 */
import { DEFAULT_REVIEW_DAY, isIsoTime, isValidDate, isValidTime, isWeekday, isoMillis, type IsoTime, type LocalDate, type LocalTime } from './dates.js';
import { HIJRI_OFFSET_MAX, HIJRI_OFFSET_MIN } from './hijri.js';
import { compareFardMarks, FARD_PRAYERS, fardKey, isFardPrayer, isFardStatus, type FardMark, type FardPrayer, type FardStatus } from './fard.js';
import { cloneHomeSections, validateHomeSections, type HomeSectionPref } from './home.js';
import { cloneDayStates, DAY_STATE_INFO, parseDayStates, validateDayStates, withoutPrivateReasons, type DayStateEntry } from './day-state.js';
import {
  cloneFastingQada,
  cloneQadaPlan,
  compareQadaLogs,
  isQadaKey,
  parseFastingQada,
  parseQadaPlan,
  qadaLogKey,
  QADA_KEYS,
  type FastingQada,
  type QadaKey,
  type QadaLog,
  type QadaPlan,
} from './qada.js';
import { cloneReflection, compareReflections, reflectionContent, REFLECTION_FIELDS, reflectionKey, validateReflectionTexts, type Reflection } from './reflection.js';
import { compareReadMarks, isQuoteId, parseReadMarks, type ReadMark } from './reads.js';
import { isReciterKey } from './reciters.js';
import { latestDate, validateRelative, type KinshipRule, type Relative } from './kinship.js';
import {
  cloneHabitLoop,
  cloneHabitMethod,
  isMadeUp,
  logEntry,
  logEntryOn,
  madeUpFits,
  mergeLogEntry,
  validateHabitLoops,
  validateHabitMethod,
  validatePlan,
  type HabitLoop,
  type HabitMethod,
  type LogEntry,
  type MadeUp,
  type Plan,
  type PlanLog,
  type PlanUnit,
} from './plan.js';
import type { Rule } from './rules.js';
import {
  cleanExcusedDays,
  isGender,
  MAX_SYNCED_EXCUSED_DAYS,
  syncedDays,
  contactId,
  planFields,
  relativeFields,
  setTombLog,
  tombLog,
  withLog,
  type Gender,
  type Settings,
  type Store,
  type Tombstone,
  type TombstoneKind,
} from './storage.js';

// ── Wire shapes (contract §3) ─────────────────────────────────────────────────────────────────────────────────

export type WirePlanFields = ReturnType<typeof planFields>;
export type WirePlan = WirePlanFields & { id: string; clientUpdatedAt: IsoTime; deletedAt: null };
/** A deleted plan. The client sends only these three fields; the server may return the last fields too. */
export type WirePlanDeleted = Partial<WirePlanFields> & { id: string; clientUpdatedAt: IsoTime; deletedAt: IsoTime };
export type WirePlanItem = WirePlan | WirePlanDeleted;

export interface WireLog {
  planId: string;
  date: LocalDate;
  /** Above 0, or 0 for a day cleared by a correction. */
  amount: number;
  /** Set when the day was corrected (undo, fixed amount); see `mergeLogEntry`. */
  correctedAt?: IsoTime | null;
  /** `slips` plans: the day's slips (owner 2026-12-21). Absent elsewhere; an older server drops it. */
  slips?: number | null;
  /**
   * What the day was made up with (2026-12-22). Sent with every corrected day, null for none; a build that does not
   * know it leaves the key out, and the server then keeps what it has while it goes with the amount.
   */
  madeUp?: MadeUp | null;
}

export type WireRelativeFields = ReturnType<typeof relativeFields>;
export type WireRelative = WireRelativeFields & {
  id: string;
  lastContactedOn: LocalDate | null;
  clientUpdatedAt: IsoTime;
  deletedAt: null;
};
export type WireRelativeDeleted = Partial<WireRelativeFields> & {
  id: string;
  lastContactedOn?: LocalDate | null;
  clientUpdatedAt: IsoTime;
  deletedAt: IsoTime;
};
export type WireRelativeItem = WireRelative | WireRelativeDeleted;

export interface WireContact {
  relativeId: string;
  date: LocalDate;
  deleted: boolean;
}

export interface WireSettings {
  hijriOffset: number;
  reminderTimes: LocalTime[];
  freeMinutesPerDay: number | null;
  /** «عذر» days (2026-10-31). An older server or client omits it: none. */
  excusedDays: LocalDate[];
  /** «خصّص الرئيسية» (round 5): null or absent (an older client) = the defaults. */
  homeSections?: HomeSectionPref[] | null;
  /** «الفرائض» switch (round 5): absent (an older client) = off. */
  fardTracking?: boolean;
  /** «حال يومي» (round 6): `busy` days only, an excused day's reason stays on its device; null or absent = none. */
  dayStates?: DayStateEntry[] | null;
  /** «قضاء الفوائت» plan (round 6): null or absent = none. */
  qada?: QadaPlan | null;
  /** «تخفّف» rows covered (round 6): absent = true. */
  lightenCovered?: boolean;
  /** Reciter key (round 6): null or absent = the default. */
  reciter?: string | null;
  /** «محاسبة النفس» day, 0…6 (beta notes 2026-12): null or absent (an older client) = Friday. */
  reviewDay?: number | null;
  /** «قضاء الصيام» (owner round 8, R7): null = none. Absent (an older client or server) = not sent. */
  fastingQada?: FastingQada | null;
  /** Owner 2026-12-22: null = not answered. Absent (an older client or server) = not sent. */
  gender?: Gender | null;
  clientUpdatedAt: IsoTime;
}

/** One habit reflection (round 6). Null answers are absent; all null = a cleared reflection. */
export interface WireReflection {
  planId: string;
  date: LocalDate;
  helped: string | null;
  hard: string | null;
  note: string | null;
  clientUpdatedAt: IsoTime;
}

/** One «قضاء الفوائت» day count (round 6). `count: 0` clears the day. */
export interface WireQadaLog {
  date: LocalDate;
  prayer: QadaKey;
  count: number;
  clientUpdatedAt: IsoTime;
}

/** One read mark (round 6). */
export interface WireRead {
  quoteId: string;
  read: boolean;
  clientUpdatedAt: IsoTime;
}

/** One «الفرائض» mark (round 5). `status: null` clears it. */
export interface WireFard {
  date: LocalDate;
  prayer: FardPrayer;
  status: FardStatus | null;
  clientUpdatedAt: IsoTime;
}

/** `changes` of `POST /v1/me/practice/sync`. */
export interface SyncChanges {
  settings?: WireSettings;
  plans: WirePlanItem[];
  logs: WireLog[];
  relatives: WireRelativeItem[];
  contacts: WireContact[];
  /** «الفرائض» marks (round 5). Absent: none. */
  fard?: WireFard[];
  /** Round 6 lists. Absent: none. */
  reflections?: WireReflection[];
  qadaLogs?: WireQadaLog[];
  reads?: WireRead[];
}

export interface SyncRequest {
  since: IsoTime | null;
  changes: SyncChanges;
}

/** Settings as the server returns them; the version is `clientUpdatedAt`, else `updatedAt`. */
export interface ServerSettings {
  hijriOffset: number;
  reminderTimes: LocalTime[];
  freeMinutesPerDay: number | null;
  excusedDays?: LocalDate[];
  homeSections?: HomeSectionPref[] | null;
  fardTracking?: boolean;
  dayStates?: DayStateEntry[] | null;
  qada?: QadaPlan | null;
  lightenCovered?: boolean;
  reciter?: string | null;
  reviewDay?: number | null;
  fastingQada?: FastingQada | null;
  gender?: Gender | null;
  clientUpdatedAt?: IsoTime;
  updatedAt?: IsoTime;
}

/** `data` of `GET /v1/me/practice` and of the sync response. */
export interface SyncResponse {
  serverTime: IsoTime;
  settings: ServerSettings | null;
  plans: WirePlanItem[];
  logs: WireLog[];
  relatives: WireRelativeItem[];
  contacts: WireContact[];
  /** «الفرائض» marks (round 5); an older server omits it. */
  fard?: WireFard[];
  /** Round 6 lists; an older server omits them. */
  reflections?: WireReflection[];
  qadaLogs?: WireQadaLog[];
  reads?: WireRead[];
}

/** The contract's limit on items per sync request. */
export const MAX_SYNC_ITEMS = 500;

// ── Versions and the shared merge rules ───────────────────────────────────────────────────────────────────────

export interface Version {
  /** Milliseconds; `-Infinity` for a record never edited. */
  time: number;
  deleted: boolean;
  /** Canonical JSON of the versioned fields ('' for a tombstone). */
  content: string;
}

/**
 * How far ahead of the server a device clock may run. The server stores a later `clientUpdatedAt` or `correctedAt` as
 * its own time; the device that sent it then takes the server's copy (`applyServerChanges`), or it would win against
 * that copy, stay unacknowledged and be sent again at every sync, beating the other devices each time (cycle 2, ر5).
 */
export const CLOCK_SKEW_MS = 86_400_000;

/**
 * Orders two versions of the same record: > 0 when `a` wins, < 0 when `b` wins, 0 when identical.
 * Later time wins; at equal times a tombstone wins; then the larger canonical JSON. Commutative and total, so
 * every replica (and the server) picks the same winner whatever the order of arrival.
 */
export function compareVersions(a: Version, b: Version): number {
  if (a.time !== b.time) return a.time > b.time ? 1 : -1;
  if (a.deleted !== b.deleted) return a.deleted ? 1 : -1;
  if (a.content === b.content) return 0;
  return a.content > b.content ? 1 : -1;
}

/** Log merge for days never corrected: logging never goes down. Corrections: `mergeLogEntry`. */
export function mergeLogAmount(stored: number | undefined, incoming: number): number {
  return Math.max(stored ?? 0, incoming);
}

/** The acked version of one day's log. Uncorrected days keep the old form (the amount), so old acks stay valid. */
function logVersion(entry: LogEntry): string {
  const base = entry.correctedAt === undefined ? String(entry.amount) : `${entry.amount}@${isoMillis(entry.correctedAt)}`;
  const counted = entry.slips === undefined ? base : `${base}#${entry.slips}`;
  return entry.madeUp === undefined ? counted : `${counted}~${entry.madeUp.on}${entry.madeUp.by ? `/${entry.madeUp.by}` : ''}`;
}

/** FNV-1a 32-bit, to keep acked versions short. Not a security measure. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function versionKey(v: Version): string {
  return `${v.deleted ? 'D' : 'L'}|${Number.isFinite(v.time) ? v.time : '-'}|${v.deleted ? '' : hash(v.content)}`;
}

const planVersion = (p: Plan): Version => ({ time: isoMillis(p.updatedAt), deleted: false, content: JSON.stringify(planFields(p)) });
const relativeVersion = (r: Relative): Version => ({
  time: isoMillis(r.updatedAt),
  deleted: false,
  content: JSON.stringify(relativeFields(r)),
});
const tombVersion = (t: Tombstone): Version => ({ time: isoMillis(t.deletedAt), deleted: true, content: '' });

/**
 * The canonical settings content. `excusedDays` is added only when not empty, `homeSections` only when set and
 * `fardTracking` only when on, so settings without them keep the content older clients and acks know. Round 6 adds, in
 * this order and each only when set: `dayStates` (not empty), `qada`, `lightenCovered` (only when `false`), `reciter`.
 * The beta notes (2026-12) add `reviewDay` last, only when it is not Friday; round 8 then adds `fastingQada`, only when
 * set, and round 10 `gender`, only when set. An excused day travels as its date in `excusedDays` only, so its
 * reason is no part of the version (`withoutPrivateReasons`).
 */
export function settingsContent(s: {
  hijriOffset: number;
  reminderTimes?: LocalTime[];
  freeMinutesPerDay?: number | null;
  excusedDays?: LocalDate[];
  homeSections?: readonly HomeSectionPref[] | null;
  fardTracking?: boolean;
  dayStates?: readonly DayStateEntry[] | null;
  qada?: QadaPlan | null;
  lightenCovered?: boolean;
  reciter?: string | null;
  reviewDay?: number | null;
  fastingQada?: FastingQada | null;
  gender?: Gender | null;
}): string {
  const out: Record<string, unknown> = {
    hijriOffset: s.hijriOffset,
    reminderTimes: s.reminderTimes ?? [],
    freeMinutesPerDay: s.freeMinutesPerDay ?? null,
  };
  // Only what travels (MAX_SYNCED_EXCUSED_DAYS): a device's older days stay out of the version, so it still acks.
  if (s.excusedDays && s.excusedDays.length > 0) out.excusedDays = syncedDays(s.excusedDays);
  if (s.homeSections && s.homeSections.length > 0) out.homeSections = cloneHomeSections(s.homeSections);
  if (s.fardTracking === true) out.fardTracking = true;
  const states = wireDayStates(s.dayStates);
  if (states) out.dayStates = states;
  if (s.qada) out.qada = cloneQadaPlan(s.qada);
  if (s.lightenCovered === false) out.lightenCovered = false;
  if (s.reciter) out.reciter = s.reciter;
  if (isWeekday(s.reviewDay) && s.reviewDay !== DEFAULT_REVIEW_DAY) out.reviewDay = s.reviewDay;
  if (s.fastingQada) out.fastingQada = cloneFastingQada(s.fastingQada);
  if (s.gender) out.gender = s.gender;
  return JSON.stringify(out);
}
/** The «حال يومي» entries that travel: the newest ones, never an excused day's; null for none. */
function wireDayStates(list: readonly DayStateEntry[] | null | undefined): DayStateEntry[] | null {
  const states = syncedDays(withoutPrivateReasons(list ?? []));
  return states.length > 0 ? cloneDayStates(states) : null;
}
const settingsVersion = (s: Settings): Version => ({ time: isoMillis(s.updatedAt), deleted: false, content: settingsContent(s) });

const toIso = (ms: number): IsoTime => new Date(ms).toISOString();
const planKey = (id: string) => `plan:${id}`;
const relativeKey = (id: string) => `relative:${id}`;
const logKey = (planId: string, date: string) => `log:${planId}|${date}`;
const contactKey = (relativeId: string, date: string) => `contact:${relativeId}|${date}`;
const fardAckKey = (date: string, prayer: string) => `fard:${fardKey(date, prayer as FardPrayer)}`;
/** The acked version of a mark: its status and the edit time in milliseconds. */
const fardVersion = (m: Pick<FardMark, 'status' | 'updatedAt'>) => `${m.status ?? '-'}@${isoMillis(m.updatedAt)}`;
const reflectionAckKey = (planId: string, date: string) => `reflection:${reflectionKey(planId, date)}`;
const reflectionVersion = (r: Reflection) => `${hash(reflectionContent(r))}@${isoMillis(r.updatedAt)}`;
const qadaAckKey = (date: string, prayer: QadaKey) => `qada:${qadaLogKey(date, prayer)}`;
const qadaVersion = (l: Pick<QadaLog, 'count' | 'updatedAt'>) => `${l.count}@${isoMillis(l.updatedAt)}`;
const readAckKey = (quoteId: string) => `read:${quoteId}`;
const readVersion = (m: Pick<ReadMark, 'read' | 'updatedAt'>) => `${m.read ? 1 : 0}@${isoMillis(m.updatedAt)}`;

// ── Local changes ─────────────────────────────────────────────────────────────────────────────────────────────

function wirePlan(p: Plan): WirePlan {
  return { id: p.id, ...planFields(p), clientUpdatedAt: toIso(isoMillis(p.updatedAt) === -Infinity ? 0 : isoMillis(p.updatedAt)), deletedAt: null };
}

function wireRelative(r: Relative): WireRelative {
  return {
    id: r.id,
    ...relativeFields(r),
    lastContactedOn: latestDate(r.history) ?? null,
    clientUpdatedAt: toIso(isoMillis(r.updatedAt) === -Infinity ? 0 : isoMillis(r.updatedAt)),
    deletedAt: null,
  };
}

function wireDeleted(t: Tombstone): { id: string; clientUpdatedAt: IsoTime; deletedAt: IsoTime } {
  const at = toIso(isoMillis(t.deletedAt));
  return { id: t.id, clientUpdatedAt: at, deletedAt: at };
}

function tombstoneMap(store: Store): Map<string, Tombstone> {
  return new Map(store.tombstones.map((t) => [`${t.kind}:${t.id}`, t]));
}

/** Local state of one contact: present, removed (tombstone, or acked present but gone), or unknown here. */
function localContactState(store: Store, tombs: Map<string, Tombstone>, rel: Relative, date: string): 'live' | 'deleted' | null {
  if (rel.history.includes(date)) return 'live';
  if (tombs.has(`contact:${contactId(rel.id, date)}`)) return 'deleted';
  // Acked 'live' but gone: removed here (e.g. undoLastContact outside updateRelative). Acked 'deleted': known removal.
  const acked = store.sync.acked[contactKey(rel.id, date)];
  if (acked === 'live' || acked === 'deleted') return 'deleted';
  return null;
}

export interface LocalChangesOptions {
  /** Default {@link MAX_SYNC_ITEMS}. Settings count as one item. Plans and relatives go before logs and contacts. */
  maxItems?: number;
  /** Send everything, ignoring what the server already holds (a full re-push). */
  includeAcked?: boolean;
}

/** The `changes` body: every item whose version the server does not hold yet. Never contains programs. */
export function localChanges(store: Store, opts: LocalChangesOptions = {}): SyncChanges {
  const max = opts.maxItems ?? MAX_SYNC_ITEMS;
  const acked = opts.includeAcked ? {} : store.sync.acked;
  const pending = (key: string, version: string) => acked[key] !== version;
  const tombs = tombstoneMap(store);
  let budget = max;
  const take = <T>(list: T[], item: T) => {
    if (budget > 0) {
      list.push(item);
      budget--;
    }
  };
  const out: SyncChanges = { plans: [], logs: [], relatives: [], contacts: [] };

  const s = store.settings;
  if (s.updatedAt !== undefined && pending('settings', versionKey(settingsVersion(s))) && budget > 0) {
    out.settings = {
      hijriOffset: s.hijriOffset,
      reminderTimes: [...(s.reminderTimes ?? [])],
      freeMinutesPerDay: s.freeMinutesPerDay ?? null,
      excusedDays: syncedDays(s.excusedDays ?? []),
      homeSections: s.homeSections ? cloneHomeSections(s.homeSections) : null,
      fardTracking: s.fardTracking === true,
      dayStates: wireDayStates(s.dayStates),
      qada: s.qada ? cloneQadaPlan(s.qada) : null,
      lightenCovered: s.lightenCovered !== false,
      reciter: s.reciter ?? null,
      reviewDay: s.reviewDay ?? null,
      fastingQada: s.fastingQada ? cloneFastingQada(s.fastingQada) : null,
      gender: s.gender ?? null,
      clientUpdatedAt: toIso(isoMillis(s.updatedAt)),
    };
    budget--;
  }
  for (const p of store.plans) if (pending(planKey(p.id), versionKey(planVersion(p)))) take(out.plans, wirePlan(p));
  for (const t of store.tombstones) {
    if (t.kind === 'plan' && pending(planKey(t.id), versionKey(tombVersion(t)))) take(out.plans, wireDeleted(t));
  }
  for (const r of store.relatives) if (pending(relativeKey(r.id), versionKey(relativeVersion(r)))) take(out.relatives, wireRelative(r));
  for (const t of store.tombstones) {
    if (t.kind === 'relative' && pending(relativeKey(t.id), versionKey(tombVersion(t)))) take(out.relatives, wireDeleted(t));
  }
  // Logs and contacts only once every plan and relative fits, so the server knows each parent.
  const parentsComplete = budget > 0;
  if (parentsComplete) {
    for (const p of store.plans) {
      for (const date of Object.keys(p.log).sort()) {
        const entry = logEntryOn(p, date) as LogEntry;
        if (entry.amount <= 0 && entry.correctedAt === undefined) continue;
        if (!pending(logKey(p.id, date), logVersion(entry))) continue;
        const wire: WireLog = { planId: p.id, date, amount: entry.amount };
        if (entry.correctedAt !== undefined) {
          wire.correctedAt = toIso(isoMillis(entry.correctedAt));
          wire.madeUp = entry.madeUp ?? null;
        }
        if (entry.slips !== undefined) wire.slips = entry.slips;
        take(out.logs, wire);
      }
    }
    for (const r of store.relatives) {
      const dates = new Set(r.history);
      for (const t of store.tombstones) {
        if (t.kind === 'contact' && t.id.startsWith(`${r.id}|`)) dates.add(t.id.slice(r.id.length + 1));
      }
      for (const key of Object.keys(store.sync.acked)) {
        if (key.startsWith(`contact:${r.id}|`)) dates.add(key.slice(`contact:${r.id}|`.length));
      }
      for (const date of [...dates].sort()) {
        const state = localContactState(store, tombs, r, date);
        if (state !== null && pending(contactKey(r.id, date), state)) {
          take(out.contacts, { relativeId: r.id, date, deleted: state === 'deleted' });
        }
      }
    }
  }
  // «الفرائض» marks have no parent: they go whenever there is room left.
  const fard: WireFard[] = [];
  for (const m of store.fard ?? []) {
    if (!pending(fardAckKey(m.date, m.prayer), fardVersion(m))) continue;
    take(fard, { date: m.date, prayer: m.prayer, status: m.status, clientUpdatedAt: toIso(isoMillis(m.updatedAt)) });
  }
  if (fard.length > 0) out.fard = fard;
  // Round 6. Reflections need their plan on the server: only once every plan fits, and only for a plan this store
  // knows (live, or deleted with its tombstone in the same request).
  const reflections: WireReflection[] = [];
  if (parentsComplete) {
    const known = new Set([...store.plans.map((p) => p.id), ...store.tombstones.filter((t) => t.kind === 'plan').map((t) => t.id)]);
    for (const r of store.reflections ?? []) {
      if (!known.has(r.planId) || !pending(reflectionAckKey(r.planId, r.date), reflectionVersion(r))) continue;
      take(reflections, {
        planId: r.planId,
        date: r.date,
        helped: r.helped ?? null,
        hard: r.hard ?? null,
        note: r.note ?? null,
        clientUpdatedAt: toIso(isoMillis(r.updatedAt)),
      });
    }
  }
  if (reflections.length > 0) out.reflections = reflections;
  const qadaLogs: WireQadaLog[] = [];
  for (const l of store.qadaLogs ?? []) {
    if (!pending(qadaAckKey(l.date, l.prayer), qadaVersion(l))) continue;
    take(qadaLogs, { date: l.date, prayer: l.prayer, count: l.count, clientUpdatedAt: toIso(isoMillis(l.updatedAt)) });
  }
  if (qadaLogs.length > 0) out.qadaLogs = qadaLogs;
  const reads: WireRead[] = [];
  for (const m of store.reads ?? []) {
    if (!pending(readAckKey(m.quoteId), readVersion(m))) continue;
    take(reads, { quoteId: m.quoteId, read: m.read, clientUpdatedAt: toIso(isoMillis(m.updatedAt)) });
  }
  if (reads.length > 0) out.reads = reads;
  return out;
}

/** The request body: `since` = the last `serverTime`, plus {@link localChanges}. */
export function buildSyncRequest(store: Store, opts: LocalChangesOptions = {}): SyncRequest {
  return { since: store.sync.lastSyncedAt, changes: localChanges(store, opts) };
}

/** Total items in a changes body (settings count as one). */
export function countChanges(changes: SyncChanges): number {
  return (
    (changes.settings ? 1 : 0) +
    changes.plans.length +
    changes.logs.length +
    changes.relatives.length +
    changes.contacts.length +
    (changes.fard?.length ?? 0) +
    (changes.reflections?.length ?? 0) +
    (changes.qadaLogs?.length ?? 0) +
    (changes.reads?.length ?? 0)
  );
}

// ── Applying a server response ────────────────────────────────────────────────────────────────────────────────

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function planFromWire(w: Record<string, unknown>, held: PlanLog, updatedAt: IsoTime): Plan | null {
  const log = held.log;
  const plan: Record<string, unknown> = {
    id: w.id,
    deedSlug: w.deedSlug,
    title: w.title,
    unit: w.unit as PlanUnit,
    amount: w.amount,
    activeDaysPerWeek: w.activeDaysPerWeek,
    slots: Array.isArray(w.slots) ? [...w.slots] : w.slots,
    createdOn: w.createdOn,
    amountChangedOn: w.amountChangedOn,
    log: { ...log },
    updatedAt,
  };
  // The local log's corrections and slips stay with it (a corrected 0 is valid only with its correction time).
  if (held.logCorrectedAt && Object.keys(held.logCorrectedAt).length > 0) plan.logCorrectedAt = { ...held.logCorrectedAt };
  if (held.slips && Object.keys(held.slips).length > 0 && w.unit === 'slips') plan.slips = { ...held.slips };
  if (held.madeUp && Object.keys(held.madeUp).length > 0) plan.madeUp = { ...held.madeUp };
  if (w.habitKey !== null && w.habitKey !== undefined) plan.habitKey = w.habitKey;
  if (w.ceiling !== null && w.ceiling !== undefined) plan.ceiling = w.ceiling;
  if (w.rule !== null && w.rule !== undefined) plan.rule = w.rule as Rule;
  if (w.ebbSince !== null && w.ebbSince !== undefined) plan.ebb = { since: w.ebbSince };
  if (isRecord(w.season)) plan.season = { amount: w.season.amount, until: w.season.until, previous: w.season.previous };
  // Phase-2 fields: null or absent (an older server) means not set.
  for (const k of ['pausedOn', 'resumedOn', 'establishedOn'] as const) {
    if (w[k] !== null && w[k] !== undefined) plan[k] = w[k];
  }
  // Phase-6 prayer anchors: null or absent means none.
  if (Array.isArray(w.slotAnchors) && w.slotAnchors.some((a) => a !== null)) plan.slotAnchors = [...w.slotAnchors];
  // Round 6: «القدر الأدنى», the start amount, the restart day; 2026-12-21: the minutes of one unit. Null or absent: not set.
  for (const k of ['minimum', 'startAmount', 'restartedOn', 'unitMinutes'] as const) {
    if (w[k] !== null && w[k] !== undefined) plan[k] = w[k];
  }
  // Owner 2026-12-21, «منهجية الزلّات»: null or absent means none.
  if (isRecord(w.method)) {
    if (validateHabitMethod(w.method) !== null) return null;
    plan.method = cloneHabitMethod(w.method as unknown as HabitMethod);
  }
  // «حلقة العادة» (2026-11-01): null, absent (an older server) or empty means none. Kept in canonical field order.
  if (Array.isArray(w.loops) && w.loops.length > 0) {
    if (validateHabitLoops(w.loops) !== null) return null;
    plan.loops = (w.loops as HabitLoop[]).map(cloneHabitLoop);
  }
  try {
    return validatePlan(plan) === null ? (plan as unknown as Plan) : null;
  } catch {
    return null;
  }
}

function relativeFromWire(w: Record<string, unknown>, history: LocalDate[], updatedAt: IsoTime): Relative | null {
  const rel: Record<string, unknown> = { id: w.id, name: w.name, relation: w.relation, rule: w.rule as KinshipRule, history: [...history], updatedAt };
  // `kin` (or absent: an older server) is stored as no circle, like every relative before 2026-10-31.
  if (w.circle !== null && w.circle !== undefined && w.circle !== 'kin') rel.circle = w.circle;
  try {
    return validateRelative(rel) === null ? (rel as unknown as Relative) : null;
  } catch {
    return null;
  }
}

function wireVersion(w: Record<string, unknown>, content: string): Version | null {
  if (!isIsoTime(w.clientUpdatedAt)) return null;
  const deleted = w.deletedAt !== null && w.deletedAt !== undefined;
  if (deleted && !isIsoTime(w.deletedAt)) return null;
  return { time: isoMillis(w.clientUpdatedAt), deleted, content: deleted ? '' : content };
}

/**
 * Merges a server response into the store (pure; returns a new store) and sets `sync.lastSyncedAt` to
 * `serverTime`. Accepts the `data` object or the whole `{ data }` envelope. Invalid items are skipped; a response
 * without a valid `serverTime` throws a TypeError and changes nothing.
 */
/**
 * `incoming` settings with the days `local` holds before the ones that travelled (MAX_SYNCED_EXCUSED_DAYS): a full
 * synced list means older days may exist, and they are this device's to keep. A shorter list is the whole list.
 * An excused day never travels with its reason: `local`'s stays on every day still excused with no other state.
 */
function keepOlderDays(incoming: Settings, local: Settings): Settings {
  const out = { ...incoming };
  const days = incoming.excusedDays ?? [];
  if (days.length >= MAX_SYNCED_EXCUSED_DAYS) {
    const first = days[0] as LocalDate;
    out.excusedDays = cleanExcusedDays([...(local.excusedDays ?? []).filter((d) => d < first), ...days]);
  }
  const states = incoming.dayStates ?? [];
  if (states.length >= MAX_SYNCED_EXCUSED_DAYS) {
    const first = (states[0] as DayStateEntry).date;
    out.dayStates = parseDayStates([...(local.dayStates ?? []).filter((e) => e.date < first), ...states]);
  }
  const reasons = (local.dayStates ?? []).filter(
    (e) => DAY_STATE_INFO[e.state].excused && out.excusedDays?.includes(e.date) && !out.dayStates?.some((x) => x.date === e.date),
  );
  if (reasons.length > 0) out.dayStates = parseDayStates([...(out.dayStates ?? []), ...reasons]);
  return out;
}

export function applyServerChanges(store: Store, response: SyncResponse | { data: SyncResponse } | unknown): Store {
  const body = isRecord(response) && isRecord(response.data) ? response.data : response;
  if (!isRecord(body) || !isIsoTime(body.serverTime)) throw new TypeError('Invalid sync response: serverTime missing');
  const serverTime = body.serverTime;
  const latestTrusted = isoMillis(serverTime) + CLOCK_SKEW_MS;
  /** A local version stamped past the server's clock loses to the server's copy (see {@link CLOCK_SKEW_MS}). */
  const loses = (local: Version | null, incoming: Version) => local === null || local.time > latestTrusted || compareVersions(local, incoming) < 0;
  const aheadOfServer = (time: IsoTime | undefined) => time !== undefined && isoMillis(time) > latestTrusted;

  const acked: Record<string, string> = { ...store.sync.acked };
  const plans = new Map(store.plans.map((p) => [p.id, p]));
  const relatives = new Map(store.relatives.map((r) => [r.id, r]));
  const tombs = new Map(store.tombstones.map((t) => [`${t.kind}:${t.id}`, t]));
  const setTomb = (kind: TombstoneKind, id: string, deletedAt: IsoTime, log?: PlanLog) => {
    const t: Tombstone = { kind, id, deletedAt };
    if (log) setTombLog(t, log);
    tombs.set(`${kind}:${id}`, t);
  };

  // Settings.
  let settings = store.settings;
  if (isRecord(body.settings)) {
    const w = body.settings;
    const time = isIsoTime(w.clientUpdatedAt) ? w.clientUpdatedAt : isIsoTime(w.updatedAt) ? w.updatedAt : null;
    const off = w.hijriOffset;
    const free = w.freeMinutesPerDay;
    const valid =
      time !== null &&
      typeof off === 'number' &&
      Number.isInteger(off) &&
      off >= HIJRI_OFFSET_MIN &&
      off <= HIJRI_OFFSET_MAX &&
      Array.isArray(w.reminderTimes) &&
      w.reminderTimes.every(isValidTime) &&
      (free === null || free === undefined || (typeof free === 'number' && Number.isInteger(free) && free >= 0 && free <= 1440));
    const excused = w.excusedDays;
    const excusedValid = excused === null || excused === undefined || (Array.isArray(excused) && excused.every(isValidDate));
    const home = w.homeSections;
    const homeValid = home === null || home === undefined || validateHomeSections(home) === null;
    const fardOn = w.fardTracking;
    const fardValid = fardOn === undefined || fardOn === null || typeof fardOn === 'boolean';
    // Round 6 fields: null or absent (an older server) = not set.
    const ds = w.dayStates;
    const dsValid = ds === null || ds === undefined || validateDayStates(ds) === null;
    const qada = w.qada === null || w.qada === undefined ? null : parseQadaPlan(w.qada);
    const qadaValid = w.qada === null || w.qada === undefined || qada !== null;
    const covered = w.lightenCovered;
    const coveredValid = covered === undefined || covered === null || typeof covered === 'boolean';
    const reciter = w.reciter;
    // A reciter this build does not know (added by a newer client) reads as the default; the rest of the record applies.
    const reciterValid = reciter === undefined || reciter === null || typeof reciter === 'string';
    const reviewDay = w.reviewDay;
    const reviewDayValid = reviewDay === undefined || reviewDay === null || isWeekday(reviewDay);
    const fasting = w.fastingQada === null || w.fastingQada === undefined ? null : parseFastingQada(w.fastingQada);
    const fastingValid = w.fastingQada === null || w.fastingQada === undefined || fasting !== null;
    const gender = w.gender;
    const genderValid = gender === undefined || gender === null || isGender(gender);
    if (
      valid && excusedValid && homeValid && fardValid && dsValid && qadaValid && coveredValid && reciterValid && reviewDayValid && fastingValid && genderValid
    ) {
      const incoming: Settings = { hijriOffset: off, updatedAt: time };
      if ((w.reminderTimes as LocalTime[]).length > 0) incoming.reminderTimes = [...(w.reminderTimes as LocalTime[])];
      if (typeof free === 'number') incoming.freeMinutesPerDay = free;
      const days = cleanExcusedDays(excused);
      if (days.length > 0) incoming.excusedDays = days;
      if (Array.isArray(home)) incoming.homeSections = cloneHomeSections(home as HomeSectionPref[]);
      if (fardOn === true) incoming.fardTracking = true;
      // A reason an older server still serves is not shown here.
      const states = withoutPrivateReasons(parseDayStates(ds));
      if (states.length > 0) incoming.dayStates = states;
      if (qada) incoming.qada = qada;
      if (covered === false) incoming.lightenCovered = false;
      if (isReciterKey(reciter)) incoming.reciter = reciter;
      if (isWeekday(reviewDay) && reviewDay !== DEFAULT_REVIEW_DAY) incoming.reviewDay = reviewDay;
      if (fasting) incoming.fastingQada = fasting;
      if (isGender(gender)) incoming.gender = gender;
      const vIn = settingsVersion(incoming);
      if (loses(settingsVersion(settings), vIn)) settings = keepOlderDays(incoming, settings);
      if (versionKey(settingsVersion(settings)) === versionKey(vIn)) acked.settings = versionKey(vIn);
    }
  }

  // Plans (before logs, so a log can find a plan created on another device).
  for (const item of arr(body.plans)) {
    if (!isRecord(item) || typeof item.id !== 'string' || item.id.length === 0) continue;
    const id = item.id;
    const local = plans.get(id);
    const tomb = tombs.get(`plan:${id}`);
    const held: PlanLog = local ?? (tomb ? tombLog(tomb) : { log: {} });
    const incomingPlan = item.deletedAt == null && isIsoTime(item.clientUpdatedAt) ? planFromWire(item, held, item.clientUpdatedAt) : null;
    const vIn = wireVersion(item, incomingPlan ? JSON.stringify(planFields(incomingPlan)) : '');
    if (!vIn || (!vIn.deleted && !incomingPlan)) continue;
    const vLocal = local ? planVersion(local) : tomb ? tombVersion(tomb) : null;
    if (loses(vLocal, vIn)) {
      if (vIn.deleted) {
        plans.delete(id);
        setTomb('plan', id, item.clientUpdatedAt as IsoTime, held);
      } else {
        plans.set(id, incomingPlan as Plan);
        tombs.delete(`plan:${id}`);
      }
    }
    const after = plans.get(id);
    const afterTomb = tombs.get(`plan:${id}`);
    const vAfter = after ? planVersion(after) : afterTomb ? tombVersion(afterTomb) : null;
    if (vAfter && versionKey(vAfter) === versionKey(vIn)) acked[planKey(id)] = versionKey(vIn);
  }

  // Relatives.
  for (const item of arr(body.relatives)) {
    if (!isRecord(item) || typeof item.id !== 'string' || item.id.length === 0) continue;
    const id = item.id;
    const local = relatives.get(id);
    const tomb = tombs.get(`relative:${id}`);
    const incomingRel =
      item.deletedAt == null && isIsoTime(item.clientUpdatedAt) ? relativeFromWire(item, local?.history ?? [], item.clientUpdatedAt) : null;
    const vIn = wireVersion(item, incomingRel ? JSON.stringify(relativeFields(incomingRel)) : '');
    if (!vIn || (!vIn.deleted && !incomingRel)) continue;
    const vLocal = local ? relativeVersion(local) : tomb ? tombVersion(tomb) : null;
    if (loses(vLocal, vIn)) {
      if (vIn.deleted) {
        relatives.delete(id);
        setTomb('relative', id, item.clientUpdatedAt as IsoTime);
      } else {
        relatives.set(id, incomingRel as Relative);
        tombs.delete(`relative:${id}`);
      }
    }
    const after = relatives.get(id);
    const afterTomb = tombs.get(`relative:${id}`);
    const vAfter = after ? relativeVersion(after) : afterTomb ? tombVersion(afterTomb) : null;
    if (vAfter && versionKey(vAfter) === versionKey(vIn)) acked[relativeKey(id)] = versionKey(vIn);
  }

  // Logs: the later correction wins, else the larger amount (mergeLogEntry).
  for (const item of arr(body.logs)) {
    if (!isRecord(item) || typeof item.planId !== 'string' || !isValidDate(item.date)) continue;
    const amount = item.amount;
    const correctedAt = isIsoTime(item.correctedAt) ? item.correctedAt : undefined;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 || (amount === 0 && correctedAt === undefined)) continue;
    const slips = typeof item.slips === 'number' && Number.isInteger(item.slips) && item.slips >= 0 ? item.slips : undefined;
    const madeUp = isMadeUp(item.madeUp, item.date) && madeUpFits(item.madeUp, amount) ? { on: item.madeUp.on, ...(item.madeUp.by !== undefined ? { by: item.madeUp.by } : {}) } : undefined;
    const incoming = logEntry(amount, correctedAt, slips, madeUp);
    const key = logKey(item.planId, item.date);
    const plan = plans.get(item.planId);
    const tomb = plan ? undefined : tombs.get(`plan:${item.planId}`);
    // A deleted plan keeps its logs in the tombstone (the server keeps them too).
    const holder: PlanLog | undefined = plan ?? (tomb ? tombLog(tomb) : undefined);
    if (!holder) continue;
    const local = logEntryOn(holder, item.date);
    const merged = aheadOfServer(local?.correctedAt) ? incoming : mergeLogEntry(local, incoming);
    if (merged !== local) {
      const corrected = { ...holder.logCorrectedAt };
      if (merged.correctedAt !== undefined) corrected[item.date] = merged.correctedAt;
      else delete corrected[item.date];
      const daySlips: Record<LocalDate, number> = { ...holder.slips };
      if (merged.slips !== undefined) daySlips[item.date] = merged.slips;
      else delete daySlips[item.date];
      const dayMadeUp: Record<LocalDate, MadeUp> = { ...holder.madeUp };
      if (merged.madeUp !== undefined) dayMadeUp[item.date] = merged.madeUp;
      else delete dayMadeUp[item.date];
      const next: PlanLog = {
        log: { ...holder.log, [item.date]: merged.amount },
        ...(Object.keys(corrected).length > 0 ? { logCorrectedAt: corrected } : {}),
        ...(Object.keys(daySlips).length > 0 ? { slips: daySlips } : {}),
        ...(Object.keys(dayMadeUp).length > 0 ? { madeUp: dayMadeUp } : {}),
      };
      if (plan) plans.set(plan.id, withLog(plan, next));
      else if (tomb) {
        const t: Tombstone = { kind: tomb.kind, id: tomb.id, deletedAt: tomb.deletedAt };
        setTombLog(t, next);
        tombs.set(`plan:${item.planId}`, t);
      }
    }
    if (logVersion(merged) === logVersion(incoming)) acked[key] = logVersion(incoming);
  }

  // Contacts: union with tombstones; an unpushed local change is the later write and stays.
  const view: Store = { ...store, sync: { ...store.sync, acked } };
  for (const item of arr(body.contacts)) {
    if (!isRecord(item) || typeof item.relativeId !== 'string' || !isValidDate(item.date) || typeof item.deleted !== 'boolean') continue;
    const rel = relatives.get(item.relativeId);
    if (!rel) continue;
    const key = contactKey(rel.id, item.date);
    const incoming = item.deleted ? 'deleted' : 'live';
    const local = localContactState(view, tombs, rel, item.date);
    if (local === incoming) {
      acked[key] = incoming;
      continue;
    }
    if (local !== null && local !== acked[key]) continue;
    const cid = `contact:${contactId(rel.id, item.date)}`;
    if (item.deleted) {
      if (rel.history.includes(item.date)) relatives.set(rel.id, { ...rel, history: rel.history.filter((d) => d !== item.date) });
    } else if (!rel.history.includes(item.date)) {
      relatives.set(rel.id, { ...rel, history: [...rel.history, item.date] });
    }
    tombs.delete(cid);
    acked[key] = incoming;
  }

  // «الفرائض» marks: last writer wins per (date, prayer).
  const fardMarks = new Map((store.fard ?? []).map((m) => [fardKey(m.date, m.prayer), m]));
  for (const item of arr(body.fard)) {
    if (!isRecord(item) || !isValidDate(item.date) || !isFardPrayer(item.prayer) || !isIsoTime(item.clientUpdatedAt)) continue;
    if (item.status !== null && !isFardStatus(item.status)) continue;
    const incoming: FardMark = { date: item.date, prayer: item.prayer, status: item.status as FardStatus | null, updatedAt: item.clientUpdatedAt };
    const key = fardKey(incoming.date, incoming.prayer);
    const local = fardMarks.get(key);
    if (!local || aheadOfServer(local.updatedAt) || compareFardMarks(local, incoming) < 0) fardMarks.set(key, incoming);
    const after = fardMarks.get(key) as FardMark;
    if (fardVersion(after) === fardVersion(incoming)) acked[fardAckKey(incoming.date, incoming.prayer)] = fardVersion(incoming);
  }

  // Round 6: reflections (their plan must be known here, live or deleted), «قضاء» day counts and read marks.
  const reflections = new Map((store.reflections ?? []).map((r) => [reflectionKey(r.planId, r.date), r]));
  for (const item of arr(body.reflections)) {
    if (!isRecord(item) || typeof item.planId !== 'string' || !isValidDate(item.date) || !isIsoTime(item.clientUpdatedAt)) continue;
    if (!plans.has(item.planId) && !tombs.has(`plan:${item.planId}`)) continue;
    if (validateReflectionTexts(item) !== null) continue;
    const incoming: Reflection = { planId: item.planId, date: item.date, updatedAt: item.clientUpdatedAt };
    for (const k of REFLECTION_FIELDS) if (typeof item[k] === 'string' && (item[k] as string).length > 0) incoming[k] = item[k] as string;
    const clean = cloneReflection(incoming);
    const key = reflectionKey(clean.planId, clean.date);
    const local = reflections.get(key);
    if (!local || aheadOfServer(local.updatedAt) || compareReflections(local, clean) < 0) reflections.set(key, clean);
    if (reflectionVersion(reflections.get(key) as Reflection) === reflectionVersion(clean)) acked[reflectionAckKey(clean.planId, clean.date)] = reflectionVersion(clean);
  }
  const qadaLogs = new Map((store.qadaLogs ?? []).map((l) => [qadaLogKey(l.date, l.prayer), l]));
  for (const item of arr(body.qadaLogs)) {
    if (!isRecord(item) || !isValidDate(item.date) || !isQadaKey(item.prayer) || !isIsoTime(item.clientUpdatedAt)) continue;
    if (typeof item.count !== 'number' || !Number.isInteger(item.count) || item.count < 0) continue;
    const incoming: QadaLog = { date: item.date, prayer: item.prayer, count: item.count, updatedAt: item.clientUpdatedAt };
    const key = qadaLogKey(incoming.date, incoming.prayer);
    const local = qadaLogs.get(key);
    if (!local || aheadOfServer(local.updatedAt) || compareQadaLogs(local, incoming) < 0) qadaLogs.set(key, incoming);
    if (qadaVersion(qadaLogs.get(key) as QadaLog) === qadaVersion(incoming)) acked[qadaAckKey(incoming.date, incoming.prayer)] = qadaVersion(incoming);
  }
  const reads = new Map((store.reads ?? []).map((m) => [m.quoteId, m]));
  for (const item of arr(body.reads)) {
    if (!isRecord(item) || !isQuoteId(item.quoteId) || typeof item.read !== 'boolean' || !isIsoTime(item.clientUpdatedAt)) continue;
    const incoming: ReadMark = { quoteId: item.quoteId.toLowerCase(), read: item.read, updatedAt: item.clientUpdatedAt };
    const local = reads.get(incoming.quoteId);
    if (!local || aheadOfServer(local.updatedAt) || compareReadMarks(local, incoming) < 0) reads.set(incoming.quoteId, incoming);
    if (readVersion(reads.get(incoming.quoteId) as ReadMark) === readVersion(incoming)) acked[readAckKey(incoming.quoteId)] = readVersion(incoming);
  }

  // A pushed contact removal that the server now holds needs no tombstone any more.
  for (const [k, t] of tombs) {
    if (t.kind === 'contact' && acked[`contact:${t.id}`] === 'deleted') tombs.delete(k);
  }

  const relList = [...relatives.values()].map((r) => {
    const last = latestDate(r.history);
    const out: Relative = { ...r };
    if (last === undefined) delete out.lastContactedOn;
    else out.lastContactedOn = last;
    return out;
  });

  // Forget acks of logs and contacts whose plan or relative is gone.
  for (const key of Object.keys(acked)) {
    if (key.startsWith('log:')) {
      const planId = key.slice(4, key.lastIndexOf('|'));
      if (!plans.has(planId) && !tombs.has(`plan:${planId}`)) delete acked[key];
    }
    if (key.startsWith('contact:') && !relatives.has(key.slice(8, key.lastIndexOf('|')))) delete acked[key];
    if (key.startsWith('reflection:')) {
      const planId = key.slice(11, key.lastIndexOf('|'));
      if (!plans.has(planId) && !tombs.has(`plan:${planId}`)) delete acked[key];
    }
  }

  const next: Store = {
    ...store,
    plans: [...plans.values()],
    relatives: relList,
    settings,
    tombstones: [...tombs.values()],
    sync: { lastSyncedAt: serverTime, acked },
  };
  if (fardMarks.size > 0) {
    next.fard = [...fardMarks.values()].sort((a, b) =>
      a.date !== b.date ? (a.date < b.date ? -1 : 1) : FARD_PRAYERS.indexOf(a.prayer) - FARD_PRAYERS.indexOf(b.prayer),
    );
  }
  if (reflections.size > 0) {
    next.reflections = [...reflections.values()].sort((a, b) =>
      a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.planId < b.planId ? -1 : a.planId > b.planId ? 1 : 0,
    );
  }
  if (qadaLogs.size > 0) {
    next.qadaLogs = [...qadaLogs.values()].sort((a, b) =>
      a.date !== b.date ? (a.date < b.date ? -1 : 1) : QADA_KEYS.indexOf(a.prayer) - QADA_KEYS.indexOf(b.prayer),
    );
  }
  if (reads.size > 0) next.reads = parseReadMarks([...reads.values()]);
  return next;
}
