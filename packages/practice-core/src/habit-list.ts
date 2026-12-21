/**
 * «العادات» with the «تخفّف» programs (owner round 6, C-02e; docs/plan/2026-11-09-owner-round-6.md §2): the programs
 * appear as habits of type «تخفّف» beside the habits to build. They are COVERED by default: a neutral row with no sin
 * name; tapping asks the fingerprint / PIN (app) or the privacy code (web) before any detail shows. The member may turn
 * the covering off (`settings.lightenCovered = false`, synced). Never blurred text. Encryption is unchanged: the program
 * itself stays in the vault and in device memory; only the switch syncs.
 *
 * When the programs are locked (not in memory) the list holds one covered «تخفّف» row with no count. Pure.
 */
import { nowIso, type IsoTime, type LocalDate } from './dates.js';
import { isPaused, startSuggestion, type Plan } from './plan.js';
import { withCustomPeriodic } from './periodic.js';
import { activePrograms, cleanOwnText, type SinProgram } from './sin-program.js';
import { updateSettings, type Store } from './storage.js';
import type { Rule } from './rules.js';

// ── «عادة ليست في القائمة» ──────────────────────────────────────────────────────────────────────────────────────
//
// Owner request (2026-12-19): a member may add a habit that is not in the catalog. It is a plain plan with
// {@link CUSTOM_HABIT_KEY} as its habit key and deed slug (no deed page, no evidence, no «لماذا»: nothing religious is
// tied to it), the member's own words as its title, and one of two units. It goes through the same steps as a catalog
// habit (time, amount, hard day) and counts as a sapling. Like every plan it syncs in clear: a sin belongs in «تخفّف»,
// which is encrypted, and the add form says so.

/** The habit key and deed slug of a habit the member named. */
export const CUSTOM_HABIT_KEY = 'custom-habit';
/** Characters (code points) of its name: short enough for a row and a reminder title. */
export const CUSTOM_HABIT_TITLE_MAX = 40;
/** «مرة» (done or not, then a count) or «دقائق» (time spent). */
export const CUSTOM_HABIT_UNITS = ['times', 'minutes'] as const;
export type CustomHabitUnit = (typeof CUSTOM_HABIT_UNITS)[number];

/** The name as stored (see {@link cleanOwnText}); `null` when empty. */
export function cleanCustomHabitTitle(title: unknown): string | null {
  return cleanOwnText(title, CUSTOM_HABIT_TITLE_MAX);
}

/** The catalog-shaped entry the add steps run on (the web's `PracticeHabit`, the app's `CatalogHabit`). */
export interface CustomHabitTemplate {
  key: string;
  titleAr: string;
  titleEn: string;
  deed: string;
  unit: CustomHabitUnit;
  unitLabelAr: string;
  unitLabelEn: string;
  start: { far: number; near: number };
  /** Never set: we hold no time estimate for a habit the member named (the catalog's `unitSeconds`). */
  unitSeconds?: number;
  defaultRule: Rule;
  defaultSlots: string[];
  basis: 'organizational';
  evidence: string[];
}

/**
 * The entry for a habit the member named: every day at 10:00 by default (owner round 8, W9); minutes start at the lecture's far / near
 * amounts ({@link startSuggestion}), times at once a day (as a good deed's habit). The name is cleaned; an empty one
 * stays empty (the add form asks for it, and `createPlan` refuses a plan without a title).
 */
export function customHabitTemplate(title: string, unit: CustomHabitUnit): CustomHabitTemplate {
  const name = cleanCustomHabitTitle(title) ?? '';
  const minutes = unit === 'minutes';
  return {
    key: CUSTOM_HABIT_KEY,
    titleAr: name,
    titleEn: name,
    deed: CUSTOM_HABIT_KEY,
    unit,
    unitLabelAr: minutes ? 'دقيقة' : 'مرة',
    unitLabelEn: minutes ? 'minutes' : 'time',
    start: minutes ? { far: startSuggestion('far'), near: startSuggestion('near') } : { far: 1, near: 1 },
    defaultRule: { kind: 'daily' },
    defaultSlots: ['10:00'],
    basis: 'organizational',
    evidence: [],
  };
}

/** A catalog entry as {@link catalogMatchesFor} reads it. */
export interface NamedHabit {
  key: string;
  titleAr: string;
  titleEn: string;
}

/** Shorter names than this are compared whole only: «صوم» would otherwise suggest every fast. */
const SIMILAR_MIN_LENGTH = 3;
/** The most similar habits offered under the name. */
const SIMILAR_MAX = 3;

/**
 * A habit name as compared with the catalog: no diacritics or tatweel, one form of alef, ta marbuta as ha, alef
 * maqsura and the hamza seats as their letters, no «ال» at the start of a word, no punctuation, lower case.
 */
export function foldHabitName(name: string): string {
  return name
    .normalize('NFC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0626/g, '\u064A')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.startsWith('\u0627\u0644') ? word.slice(2) : word))
    .join(' ');
}

/**
 * «إضافة أخرى» (owner round 8, W6): the catalog habits a typed name already names. `exact`: one whose Arabic or English
 * title is the same name once both are folded ({@link foldHabitName}); the member is offered it instead of a habit of
 * their own. `similar`: up to three others whose title holds the name or is held in it, offered beside.
 */
export function catalogMatchesFor<H extends NamedHabit>(name: string, habits: readonly H[]): { exact: H | null; similar: H[] } {
  const needle = foldHabitName(name);
  if (needle === '') return { exact: null, similar: [] };
  const titles = (h: H) => [foldHabitName(h.titleAr), foldHabitName(h.titleEn)];
  const exact = habits.find((h) => titles(h).includes(needle)) ?? null;
  const similar =
    needle.length < SIMILAR_MIN_LENGTH
      ? []
      : habits.filter((h) => h !== exact && titles(h).some((t) => t.includes(needle) || (t.length >= SIMILAR_MIN_LENGTH && needle.includes(t)))).slice(0, SIMILAR_MAX);
  return { exact, similar };
}

/** True when «تخفّف» rows are covered (the default). */
export function isLightenCovered(store: Pick<Store, 'settings'>): boolean {
  return store.settings.lightenCovered !== false;
}

/** Turns the covering on (default, stored as absent) or off. */
export function setLightenCovered(store: Store, covered: boolean, now: IsoTime = nowIso()): Store {
  return updateSettings(store, { lightenCovered: covered ? undefined : false }, now);
}

export type HabitListRow =
  /** A habit to build («بناء»). */
  | { kind: 'habit'; plan: Plan }
  /**
   * A «تخفّف» program shown as a habit. `program` is null while locked (one generic row). When `covered`, the client
   * shows a neutral row and asks for unlocking before rendering anything from `program`.
   */
  | { kind: 'lighten'; covered: boolean; locked: boolean; program: SinProgram | null; startedOn: LocalDate | null };

export interface HabitListOptions {
  isPeriodicAct?: (plan: Plan) => boolean;
  /**
   * Round 7 (C6): false while the member has no «رمز الخصوصية» (the programs stay on this device, unencrypted, and
   * there is nothing to unlock): the rows show like any habit. Default: the setting ({@link isLightenCovered}).
   */
  covered?: boolean;
}

/**
 * The rows of «العادات»: live habits (not archived, not periodic) in the store's order, then the «تخفّف» programs
 * (oldest first). `programs`: the unlocked programs, or null when locked (then one covered row if `hasPrograms`).
 */
export function habitListRows(
  store: Pick<Store, 'plans' | 'settings'>,
  programs: readonly SinProgram[] | null,
  opts: HabitListOptions & { hasPrograms?: boolean } = {},
): HabitListRow[] {
  const periodic = withCustomPeriodic(opts.isPeriodicAct);
  const rows: HabitListRow[] = store.plans.filter((p) => !isPaused(p) && !periodic(p)).map((plan) => ({ kind: 'habit' as const, plan }));
  if (programs === null) {
    if (opts.hasPrograms) rows.push({ kind: 'lighten', covered: true, locked: true, program: null, startedOn: null });
    return rows;
  }
  const covered = opts.covered ?? isLightenCovered(store);
  for (const program of [...activePrograms(programs)].sort((a, b) => (a.startedOn < b.startedOn ? -1 : 1))) {
    rows.push({ kind: 'lighten', covered, locked: false, program, startedOn: program.startedOn });
  }
  return rows;
}
