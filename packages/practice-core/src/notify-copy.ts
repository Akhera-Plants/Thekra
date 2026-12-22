/**
 * «مراجعة التنبيهات» (owner, 2026-12-21): the words of every notification kind are reviewed and approved at
 * /admin/notifications, and a kind can be stopped there for everyone. The API serves only approved words
 * (`GET /v1/notification-texts`, {@link NotificationCopy}); every sender (the app's local notifications, the web push
 * planner) fills them in, and keeps its own built-in words for a kind with no approved text yet.
 *
 * - {@link NOTIFICATION_TEXT_RULES}: which field of a kind the desk may write (a habit's title is its own name, the
 *   people count is a plural the clients build), and the placeholders it may use. `{quote}` is an excerpt of a library
 *   text the server writes out before serving; a client never sees it.
 * - Several approved texts of a kind take turns by the notification's key ({@link copyWords}): the same reminder keeps
 *   its words across re-plans.
 */
import type { NotificationKind } from './notify.js';

export type NotificationTextField = 'title' | 'body';

export interface NotificationTextRule {
  /** The fields the desk may write; the other keeps the sender's own words. */
  fields: readonly NotificationTextField[];
  /** Placeholders the texts of this kind may use, without braces. */
  vars: readonly string[];
  /** Placeholders the body must keep (the amount of a habit, the occasion's name). */
  bodyNeeds: readonly string[];
  /** True when a body may carry `{quote}`, an excerpt of a verse or hadith of the library. */
  quote: boolean;
}

const rule = (fields: readonly NotificationTextField[], vars: readonly string[] = [], bodyNeeds: readonly string[] = [], quote = false): NotificationTextRule => ({
  fields,
  vars,
  bodyNeeds,
  quote,
});

/** One rule per kind the policy plans. The private moment's title is fixed by the privacy rule (never the sin). */
export const NOTIFICATION_TEXT_RULES: Readonly<Record<NotificationKind, NotificationTextRule>> = {
  habit: rule(['body'], ['amount'], ['amount']),
  periodic: rule(['title']),
  evening: rule(['title', 'body'], [], [], true),
  friday: rule(['title', 'body'], [], [], true),
  private: rule(['body']),
  occasion: rule(['title', 'body'], ['title'], ['title']),
  strategy: rule(['title']),
  intention: rule(['title', 'body'], [], [], true),
  fardEarly: rule(['title', 'body'], ['prayer'], [], true),
  digest: rule(['title']),
  unlogged: rule(['title', 'body'], [], [], true),
};

/** Characters at most: a title and a body as a phone shows them before cutting. */
export const NOTIFICATION_TITLE_MAX = 60;
export const NOTIFICATION_BODY_MAX = 180;
/** Approved texts of one kind at most. */
export const NOTIFICATION_TEXTS_PER_KIND = 12;

export type NotificationWords = Partial<Record<NotificationTextField, string>>;

/** One approved text, in both languages, with only the fields its kind allows. */
export interface NotificationCopyText {
  id: string;
  ar: NotificationWords;
  en: NotificationWords;
}

/** What the API serves: the kinds stopped for everyone, and the approved texts per kind. */
export interface NotificationCopy {
  disabled: NotificationKind[];
  texts: Partial<Record<NotificationKind, NotificationCopyText[]>>;
}

export const EMPTY_NOTIFICATION_COPY: NotificationCopy = { disabled: [], texts: {} };

const PLACEHOLDER = /\{([a-zA-Z]+)\}/g;

/** The placeholders of a text, without braces, in order of appearance. */
export function placeholdersOf(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((m) => m[1] as string);
}

/**
 * What is wrong with one field of a text of `kind` (empty when nothing). The desk shows these and the API refuses
 * them: a field the kind does not allow, an unknown placeholder, a body without the placeholder it needs, `{quote}`
 * where no quote is allowed or attached, or a text too long.
 */
export function notificationTextProblems(
  kind: NotificationKind,
  field: NotificationTextField,
  text: string,
  options: { hasQuote?: boolean } = {},
): string[] {
  const rules = NOTIFICATION_TEXT_RULES[kind];
  if (!rules.fields.includes(field)) return ['fieldNotEditable'];
  const problems: string[] = [];
  if (text.trim().length === 0) problems.push('empty');
  if (text.length > (field === 'title' ? NOTIFICATION_TITLE_MAX : NOTIFICATION_BODY_MAX)) problems.push('tooLong');
  const used = placeholdersOf(text);
  for (const name of used) {
    if (name === 'quote') {
      if (field !== 'body' || !rules.quote || !options.hasQuote) problems.push('quoteNotAllowed');
    } else if (!rules.vars.includes(name)) problems.push('unknownPlaceholder');
  }
  if (field === 'body') for (const need of rules.bodyNeeds) if (!used.includes(need)) problems.push('missingPlaceholder');
  if (field === 'body' && options.hasQuote && !used.includes('quote')) problems.push('quoteUnused');
  return [...new Set(problems)];
}

/** `{name}` → `vars.name`; an unknown name stays as it is (the API refuses it before it is served). */
export function fillNotificationText(text: string, vars: Readonly<Record<string, string>>): string {
  return text.replace(PLACEHOLDER, (whole, name: string) => vars[name] ?? whole);
}

/** FNV-1a: the same key always picks the same text. */
function hashKey(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** True unless the desk stopped this kind for everyone. */
export function kindEnabled(copy: NotificationCopy | undefined, kind: NotificationKind): boolean {
  return !copy?.disabled.includes(kind);
}

/**
 * The approved words of one planned notification (its `key` picks among the kind's texts), placeholders filled.
 * Undefined fields keep the sender's own words; `{}` when the kind has no approved text.
 */
export function copyWords(
  copy: NotificationCopy | undefined,
  kind: NotificationKind,
  key: string,
  locale: 'ar' | 'en',
  vars: Readonly<Record<string, string>> = {},
): NotificationWords {
  const texts = copy?.texts[kind];
  if (!texts || texts.length === 0) return {};
  const words = (texts[hashKey(key) % texts.length] as NotificationCopyText)[locale];
  const out: NotificationWords = {};
  for (const field of NOTIFICATION_TEXT_RULES[kind].fields) {
    const text = words[field];
    if (typeof text === 'string' && text.trim()) out[field] = fillNotificationText(text, vars);
  }
  return out;
}

function parseWords(kind: NotificationKind, raw: unknown): NotificationWords | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const out: NotificationWords = {};
  for (const field of NOTIFICATION_TEXT_RULES[kind].fields) {
    const text = r[field];
    if (typeof text === 'string' && text.trim() && !placeholdersOf(text).includes('quote')) out[field] = text;
  }
  return out;
}

/** Never throws: what the API served (or a cached copy) → a {@link NotificationCopy}; anything unexpected is dropped. */
export function parseNotificationCopy(raw: unknown): NotificationCopy {
  if (typeof raw !== 'object' || raw === null) return EMPTY_NOTIFICATION_COPY;
  const r = raw as Record<string, unknown>;
  const kinds = Object.keys(NOTIFICATION_TEXT_RULES) as NotificationKind[];
  const disabled = Array.isArray(r.disabled) ? kinds.filter((k) => (r.disabled as unknown[]).includes(k)) : [];
  const texts: NotificationCopy['texts'] = {};
  const rawTexts = typeof r.texts === 'object' && r.texts !== null ? (r.texts as Record<string, unknown>) : {};
  for (const kind of kinds) {
    const list = rawTexts[kind];
    if (!Array.isArray(list)) continue;
    const parsed = list.slice(0, NOTIFICATION_TEXTS_PER_KIND).flatMap((item): NotificationCopyText[] => {
      if (typeof item !== 'object' || item === null) return [];
      const t = item as Record<string, unknown>;
      const ar = parseWords(kind, t.ar);
      const en = parseWords(kind, t.en);
      return typeof t.id === 'string' && ar && en && Object.keys(ar).length > 0 ? [{ id: t.id, ar, en }] : [];
    });
    if (parsed.length > 0) texts[kind] = parsed;
  }
  return { disabled, texts };
}
