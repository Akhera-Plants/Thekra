/**
 * The periodic acts the trial layouts (`homeLayout` a and b) offer beside the catalog (owner 2026-12-10;
 * docs/research/ui-alternatives/research_notes/الأعمال الدورية المناسبة/): the presets they stop offering, the group
 * «أعمال تترك أثرًا في القلب» in «أضف عملًا دوريًا», and «فرائض دورية» in «فرائضي». Each suggestion becomes a member's
 * own periodic act (practice-core `createCustomPeriodic`, through the «عمل من عندك» screen with `?suggestion=`): no new
 * data type and no schema change. The plans added from «فرائضي» are kept by id in the device prefs
 * (`fardPeriodicPlans`) so «فرائضي» shows them and «الأعمال الدورية» does not.
 *
 * No religious text here: a suggestion only names the good-deed topic page (`/good-deeds/<topic>`, verified slugs of
 * the public `GET /v1/good-deeds`) whose verified texts speak of it. The rhythms are organizational suggestions. Pure.
 */

import { isCustomPeriodic, type ActivePeriodicAct, type Plan, type Rule } from '@thekra/practice-core';
import { customRhythmOf, type CustomRhythmValues } from './hub-view';

/** Catalog acts the trial layouts stop offering: annual occasions or an ordinary habit. Plans already added stay listed. */
export const TRIAL_HIDDEN_PERIODIC_ACTS: ReadonlySet<string> = new Set(['khatma', 'arafah', 'ashura']);

/**
 * «أضف عملًا دوريًا»: the catalog acts not in use yet («صلة الرحم والأحباب» always, it holds several lists), without
 * the hidden ones in a trial layout.
 */
export function offeredPeriodicActs<T extends { key: string }>(acts: readonly T[], inUse: ReadonlySet<string>, trial: boolean): T[] {
  return acts.filter((a) => (a.key === 'silat' || !inUse.has(a.key)) && !(trial && TRIAL_HIDDEN_PERIODIC_ACTS.has(a.key)));
}

const FRIDAY = 5;
const FIRST_OF_MONTH = 1;

/** How often a suggestion comes back: weekly (Friday by default), monthly (the 1st), or when it happens. */
export type SuggestionRhythm = 'weekly' | 'monthly' | 'onEvent';

export const HEART_SUGGESTION_KEYS = [
  'iyada',
  'janaza',
  'islah',
  'ziyara',
  'hawaij',
  'yatim',
  'itam',
  'sirr',
  'hadiya',
  'saqy',
  'ghars',
  'salam',
  'adha',
  'jar',
  'jumuaSunan',
  'tasbih',
] as const;
export type HeartSuggestionKey = (typeof HEART_SUGGESTION_KEYS)[number];

export const FARD_PERIODIC_KEYS = ['jumua'] as const;
export type FardPeriodicKey = (typeof FARD_PERIODIC_KEYS)[number];

/** Where a suggestion sits in «أضف عملًا دوريًا»: deeds toward people, or acts of worship. */
export type SuggestionGroup = 'heart' | 'worship';

export interface HeartSuggestion {
  key: HeartSuggestionKey;
  rhythm: SuggestionRhythm;
  group: SuggestionGroup;
  /** Shows the muted line `homeLayout.periodic.suggestions.<key>.note` (a disputed narration). */
  note?: boolean;
  /** The good-deed topic page (`/good-deeds/<topic>`); none when no topic speaks of it. */
  topic?: string;
}

export interface FardSuggestion {
  key: FardPeriodicKey;
  /** Its own rule, never changed in the form. */
  rule: Rule;
  topic?: string;
}

/**
 * The suggestions, with the catalog's own acts («صلة الرحم والأحباب»، «صدقة»، «صيام الاثنين والخميس»، «الأيام البيض»،
 * «زيارة القبور») they make the report's eighteen (reports/الأعمال الدورية المناسبة.md; owner: «ضيف الـ18 كلهم»).
 * Titles and rhythm words: `homeLayout.periodic.suggestions.<key>`. «الهدية»، «سقي الماء»، «الغرس» and «صلاة التسبيح»
 * have no topic page with their texts yet, so no «فضلها» link; «صلاة التسبيح» says its narration is disputed.
 */
export const HEART_SUGGESTIONS: readonly HeartSuggestion[] = [
  { key: 'iyada', rhythm: 'onEvent', group: 'heart', topic: 'iyadat-marid' },
  // «عيادة المريض واتباع الجنائز» is one topic (its theme «الصلاة على الميت واتباع الجنائز»).
  { key: 'janaza', rhythm: 'onEvent', group: 'heart', topic: 'iyadat-marid' },
  { key: 'islah', rhythm: 'onEvent', group: 'heart', topic: 'islah-bayn-nas' },
  { key: 'ziyara', rhythm: 'monthly', group: 'heart', topic: 'hubb-fillah' },
  { key: 'hawaij', rhythm: 'weekly', group: 'heart', topic: 'qada-hawaij' },
  { key: 'yatim', rhythm: 'monthly', group: 'heart', topic: 'kafalat-yatim' },
  { key: 'itam', rhythm: 'weekly', group: 'heart', topic: 'sadaqah' },
  { key: 'sirr', rhythm: 'weekly', group: 'heart', topic: 'sadaqah' },
  { key: 'hadiya', rhythm: 'monthly', group: 'heart' },
  { key: 'saqy', rhythm: 'monthly', group: 'heart' },
  { key: 'ghars', rhythm: 'onEvent', group: 'heart' },
  { key: 'salam', rhythm: 'weekly', group: 'heart', topic: 'salam' },
  { key: 'adha', rhythm: 'onEvent', group: 'heart', topic: 'imatat-adha' },
  { key: 'jar', rhythm: 'weekly', group: 'heart', topic: 'haqq-jar' },
  { key: 'jumuaSunan', rhythm: 'weekly', group: 'worship', topic: 'jumua' },
  { key: 'tasbih', rhythm: 'monthly', group: 'worship', note: true },
];

/** «فرائض دورية» of «فرائضي»: Friday prayer only (owner 2026-12-10: no zakat here). */
export const FARD_SUGGESTIONS: readonly FardSuggestion[] = [{ key: 'jumua', rule: { kind: 'weekdays', days: [FRIDAY] }, topic: 'jumua' }];

/**
 * What `/practice/kinship?circle=sick` (the «عيادة المريض» topic's «أضف إلى خطتك») opens in a trial layout: visiting the
 * sick left «صلة الرحم والأحباب» there.
 */
export const SICK_VISIT_SUGGESTION: HeartSuggestionKey = 'iyada';

export function isFardPeriodicKey(raw: unknown): raw is FardPeriodicKey {
  return (FARD_PERIODIC_KEYS as readonly unknown[]).includes(raw);
}

/** The i18n key of a suggestion's title or rhythm words. */
export function suggestionTextKey(key: HeartSuggestionKey | FardPeriodicKey, field: 'title' | 'rhythm'): string {
  return isFardPeriodicKey(key) ? `homeLayout.fard.items.${key}.${field}` : `homeLayout.periodic.suggestions.${key}.${field}`;
}

/** What the «عمل من عندك» form opens on for `?suggestion=`. */
export interface CustomPrefill {
  titleKey: string;
  values: CustomRhythmValues;
  /** The rule the form keeps as is (no rhythm picker): a فريضة's own rule. */
  fixedRule: Rule | null;
  /** Set for a فريضة: its plan id joins `fardPeriodicPlans` once saved. */
  fard: FardPeriodicKey | null;
  /** An act that comes when something happens: the form says its monthly check is only a gentle default. */
  onEvent: boolean;
}

/**
 * The form's prefill for a suggestion key, or null for an unknown one. Weekly opens on Friday, monthly on the 1st; an
 * act that comes when something happens has no rule of its own, so it opens as a gentle monthly check on the 1st (the
 * member can change it).
 */
export function suggestionPrefill(raw: unknown, weekdayToday: number): CustomPrefill | null {
  const base = customRhythmOf(undefined, weekdayToday);
  const fard = FARD_SUGGESTIONS.find((s) => s.key === raw);
  if (fard) return { titleKey: suggestionTextKey(fard.key, 'title'), values: customRhythmOf(fard.rule, weekdayToday), fixedRule: fard.rule, fard: fard.key, onEvent: false };
  const heart = HEART_SUGGESTIONS.find((s) => s.key === raw);
  if (!heart) return null;
  const values: CustomRhythmValues = heart.rhythm === 'weekly' ? { ...base, days: [FRIDAY] } : { ...base, rhythm: 'monthly', day: FIRST_OF_MONTH };
  return { titleKey: suggestionTextKey(heart.key, 'title'), values, fixedRule: null, fard: null, onEvent: heart.rhythm === 'onEvent' };
}

const FORM_RULE_KINDS: ReadonlySet<Rule['kind']> = new Set(['weekdays', 'everyNDays', 'monthlyDay']);

/**
 * The rule the «عمل من عندك» form keeps as is: a فريضة's own rule, or a saved rule the form cannot draw (a Hijri date),
 * so editing the name or the times never turns it into a weekly rule. Null: the rhythm picker decides.
 */
export function fixedRuleOf(fard: FardPeriodicKey | null, saved: Rule | undefined): Rule | null {
  if (fard) return FARD_SUGGESTIONS.find((s) => s.key === fard)?.rule ?? null;
  return saved && !FORM_RULE_KINDS.has(saved.kind) ? saved : null;
}

/** The heart suggestions not added yet: one is added when a live act of the member's own carries its title. */
export function offeredHeartSuggestions(plans: readonly Plan[], titleOf: (key: HeartSuggestionKey) => string): HeartSuggestion[] {
  const titles = new Set(plans.filter(isCustomPeriodic).map((p) => p.title.trim()));
  return HEART_SUGGESTIONS.filter((s) => !titles.has(titleOf(s.key).trim()));
}

// ── «فرائض دورية»: the device's list of their plans ─────────────────────────────────────────────────────────────

export type FardPeriodicPlans = Partial<Record<FardPeriodicKey, string>>;

const MAX_PLAN_ID_LENGTH = 100;

/** Stored prefs → the map; unknown keys and non-string ids are dropped. Never throws. */
export function parseFardPeriodicPlans(raw: unknown): FardPeriodicPlans {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const out: FardPeriodicPlans = {};
  for (const key of FARD_PERIODIC_KEYS) {
    const id = (raw as Record<string, unknown>)[key];
    if (typeof id === 'string' && id.length > 0 && id.length <= MAX_PLAN_ID_LENGTH) out[key] = id;
  }
  return out;
}

/** Only the entries whose plan still exists (deleted here, or on another device). */
export function liveFardPlans(map: FardPeriodicPlans, plans: readonly Pick<Plan, 'id'>[]): FardPeriodicPlans {
  const ids = new Set(plans.map((p) => p.id));
  const out: FardPeriodicPlans = {};
  for (const key of FARD_PERIODIC_KEYS) {
    const id = map[key];
    if (id !== undefined && ids.has(id)) out[key] = id;
  }
  return out;
}

/** True when both maps hold the same entries. */
export function sameFardPlans(a: FardPeriodicPlans, b: FardPeriodicPlans): boolean {
  return FARD_PERIODIC_KEYS.every((key) => a[key] === b[key]);
}

/** The فريضة a plan was added as, or null. */
export function fardKeyOf(map: FardPeriodicPlans, planId: string): FardPeriodicKey | null {
  return FARD_PERIODIC_KEYS.find((key) => map[key] === planId) ?? null;
}

/** «الأعمال الدورية» of a trial layout: the acts without the ones added from «فرائضي». */
export function withoutFardActs(acts: readonly ActivePeriodicAct[], map: FardPeriodicPlans): ActivePeriodicAct[] {
  const ids = new Set(Object.values(map));
  return acts.filter((a) => a.info !== undefined || !a.plans.some((p) => ids.has(p.id)));
}
