/**
 * «أضف عملًا دوريًا» on the web (owner 2026-12-10/11; the app's mobile/src/lib/practice/periodic-suggestions.ts): the
 * catalog acts it stops offering, and the suggestions it offers in two groups, «أعمال تترك أثرًا في القلب» and «عبادات
 * في الأسبوع والشهر». Each suggestion becomes a member's own periodic act (practice-core `createCustomPeriodic`) through
 * the periodic form: no new data type, no schema change. The same keys, titles and rhythms as the app.
 *
 * No religious text here: a suggestion only names the good-deed topic page (`/good-deeds/<topic>`, verified slugs of the
 * public `GET /v1/good-deeds`) whose verified texts speak of it. The rhythms are organizational suggestions. Pure.
 */

import { isCustomPeriodic, PERIODIC_ACTS, type PeriodicActInfo, type Plan } from '@thekra/practice-core';
import type { PracticeHabit } from '@/lib/types/practice';
import type { ReminderChoice } from './reminder-interval';

/** Catalog acts no longer offered: annual occasions or an ordinary habit. Plans already added keep working. */
export const HIDDEN_PERIODIC_ACTS: ReadonlySet<string> = new Set(['khatma', 'arafah', 'ashura']);

/** The catalog acts «أضف عملًا دوريًا» offers: not the people lists (they have their own section), not the hidden ones. */
export function offeredCatalogActs(acts: readonly PeriodicActInfo[]): PeriodicActInfo[] {
  return acts.filter((a) => !a.circles && !HIDDEN_PERIODIC_ACTS.has(a.key));
}

/** How often a suggestion comes back: weekly, monthly, or when it happens. */
export type SuggestionRhythm = 'weekly' | 'monthly' | 'onEvent';

/** Where a suggestion sits: deeds toward people, or acts of worship. */
export type SuggestionGroup = 'heart' | 'worship';
export const SUGGESTION_GROUPS: readonly SuggestionGroup[] = ['heart', 'worship'];

export const SUGGESTION_KEYS = [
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
export type SuggestionKey = (typeof SUGGESTION_KEYS)[number];

export interface PeriodicSuggestion {
  key: SuggestionKey;
  rhythm: SuggestionRhythm;
  group: SuggestionGroup;
  /** Shows the muted line `practice.periodic.suggestions.<key>.note` (a disputed narration). */
  note?: boolean;
  /** The good-deed topic page (`/good-deeds/<topic>`); none when no topic speaks of it yet. */
  topic?: string;
}

/**
 * The suggestions, with the catalog's own acts the research report's eighteen. Titles and rhythm words:
 * `practice.periodic.suggestions.<key>`. «الهدية»، «سقي الماء»، «الغرس» and «صلاة التسبيح» have no topic page with
 * their texts yet, so no «فضلها» link; «صلاة التسبيح» says its narration is disputed.
 */
export const PERIODIC_SUGGESTIONS: readonly PeriodicSuggestion[] = [
  { key: 'iyada', rhythm: 'onEvent', group: 'heart', topic: 'iyadat-marid' },
  // «عيادة المريض واتباع الجنائز» is one topic.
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

/** The good-deed topic «عيادة المريض» links here (`?suggestion=iyada`): visiting the sick left the people lists. */
export const SICK_VISIT_SUGGESTION: SuggestionKey = 'iyada';

export function isSuggestionKey(raw: unknown): raw is SuggestionKey {
  return (SUGGESTION_KEYS as readonly unknown[]).includes(raw);
}

export function suggestionOf(key: SuggestionKey): PeriodicSuggestion {
  return PERIODIC_SUGGESTIONS.find((s) => s.key === key) as PeriodicSuggestion;
}

const RHYTHM_CHOICE: Record<SuggestionRhythm, ReminderChoice> = { weekly: 'week', monthly: 'month', onEvent: 'none' };

/** The reminder a suggestion's form starts on: its own rhythm; a deed that comes when something happens, none. */
export function suggestionChoice(rhythm: SuggestionRhythm): ReminderChoice {
  return RHYTHM_CHOICE[rhythm];
}

/** The suggestions not added yet: one is added when a live act of the member's own carries its title. */
export function offeredSuggestions(plans: readonly Plan[], titleOf: (key: SuggestionKey) => string): PeriodicSuggestion[] {
  const titles = new Set(plans.filter(isCustomPeriodic).map((p) => p.title.trim()));
  return PERIODIC_SUGGESTIONS.filter((s) => !titles.has(titleOf(s.key).trim()));
}

/**
 * How a good deed becomes a periodic act from its page (owner round 7, «اجعلها عملًا دوريًا» at the top): the deed's
 * catalog template that «أضف عملًا دوريًا» still offers (a people list, or a dated act such as «صيام الأيام البيض»),
 * else the first suggestion whose topic is this deed. Visiting the sick is the suggestion «عيادة المريض», not a people
 * list. Null when the deed has no periodic form.
 */
export type DeedPeriodic = { kind: 'template'; habit: PracticeHabit } | { kind: 'suggestion'; key: SuggestionKey };

export function deedPeriodicOf(deed: string, habits: readonly PracticeHabit[]): DeedPeriodic | null {
  const hidden = (key: string) => PERIODIC_ACTS.some((act) => HIDDEN_PERIODIC_ACTS.has(act.key) && act.templates.includes(key));
  const template = habits.find((h) => h.deed === deed && h.kind === 'periodic' && !hidden(h.key));
  if (template) return template.people === 'sick' ? { kind: 'suggestion', key: SICK_VISIT_SUGGESTION } : { kind: 'template', habit: template };
  const suggestion = PERIODIC_SUGGESTIONS.find((s) => s.topic === deed);
  return suggestion ? { kind: 'suggestion', key: suggestion.key } : null;
}
