/**
 * Global search text rules (src/modules/search). `searchKey` mirrors the SQL function `thekra_search_key` of
 * migration 20261220120000_global_search, which fills `Quote.searchKey`; test/search.e2e-spec.ts compares the two on
 * every topic name. The Quran's Uthmani spelling has its own SQL key (`thekra_search_quran_key`), applied to verses
 * only, and needs no TypeScript twin: a query is always typed in the common spelling.
 */

const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const FOLD: Readonly<Record<string, string>> = {
  'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ؤ': 'ء', 'ئ': 'ء', 'ى': 'ي', 'ة': 'ه', 'ی': 'ي', 'ک': 'ك',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};
const FOLDED = /[أإآٱؤئىةیک٠-٩۰-۹]/g;
const NOT_WORD = /[^\u0621-\u063A\u0641-\u064A0-9a-z]+/g;

/** The search key of a text or a query: marks out, letters folded, one space between words and at both ends. */
export function searchKey(input: string): string {
  const folded = input
    .replace(MARKS, '')
    .replace(FOLDED, (char) => FOLD[char] ?? char)
    .replaceAll('ءا', 'ا')
    .toLowerCase()
    .replace(NOT_WORD, ' ')
    .trim();
  return ` ${folded} `;
}

/** The marks `searchKey` drops, as a regex source (Postgres reads the same \\u escapes). */
export const MARKS_PATTERN = MARKS.source;
const HAMZA_SEAT = /[أإآؤئ]/;

/**
 * The words of a query that carry a hamza seat, marks out (`إيمان` of «الإِيمَان»). The key folds the seats, so
 * «إيمان» also finds «أيمان»; the search ranks first the texts that keep the seat as typed. Two-letter words (أن، إن)
 * are left out: they are in most texts, and checking each spelling would cost more than it helps.
 */
export function hamzaSpellings(raw: string): string[] {
  const words = raw.slice(0, SEARCH_QUERY_MAX).replace(MARKS, '').replaceAll('ٱ', 'ا').split(/[^\u0621-\u064A]+/u);
  const spelled = words.filter((word) => word.length > WORD_TERM_LENGTH && HAMZA_SEAT.test(word));
  return [...new Set(spelled)].slice(0, MAX_TERMS);
}

/** Longest query the API reads (characters before folding). */
export const SEARCH_QUERY_MAX = 100;
/** Words of a query that take part in the match; the rest are ignored. */
const MAX_TERMS = 6;
/** A term this short is matched as a whole word (an index cannot help a substring of two letters). */
const WORD_TERM_LENGTH = 2;
/** «الصبر» also finds «صبر» and «اصبروا»: the article (with و ف ب ك before it) is dropped from a long enough word. */
const ARTICLE = /^[وفبك]?ال/;
const MIN_STEM = 3;

export interface ISearchTerm {
  /** What the text must contain. */
  core: string;
  /** True for a two-letter word: it must stand as a word, after an optional و ف ب ك ل and article. */
  whole: boolean;
}

export interface ISearchQuery {
  /** The whole query as a key without the outer spaces («انما الاعمال بالنيات»); empty when nothing is left. */
  phrase: string;
  /** The terms every text must contain. Empty: texts are not searched (one letter), topics still are. */
  terms: ISearchTerm[];
}

export function parseSearchQuery(raw: string): ISearchQuery {
  const phrase = searchKey(raw.slice(0, SEARCH_QUERY_MAX)).trim();
  if (!phrase) return { phrase: '', terms: [] };
  const terms: ISearchTerm[] = [];
  const seen = new Set<string>();
  for (const word of phrase.split(' ').slice(0, MAX_TERMS)) {
    const stem = word.replace(ARTICLE, '');
    const core = stem.length >= MIN_STEM ? stem : word;
    if (core.length < WORD_TERM_LENGTH || seen.has(core)) continue;
    seen.add(core);
    terms.push({ core, whole: core.length === WORD_TERM_LENGTH });
  }
  return { phrase, terms };
}

/** Match tier of a name against a query (topics): lower is better, null is no match. */
export function nameMatchTier(nameKey: string, query: ISearchQuery): number | null {
  if (!query.phrase) return null;
  const { phrase } = query;
  if (nameKey === ` ${phrase} `) return 0;
  if (nameKey.startsWith(` ${phrase}`)) return 1;
  if (nameKey.includes(` ${phrase}`)) return 2;
  if (nameKey.includes(phrase)) return 3;
  const words = phrase.split(' ').filter((word) => word.length >= WORD_TERM_LENGTH);
  if (words.length > 1 && words.every((word) => nameKey.includes(word.replace(ARTICLE, '') || word))) return 4;
  return null;
}

// ── Highlighting ─────────────────────────────────────────────────────────────

/** Letters a folded query letter stands for in a stored text, and the marks that may sit between letters. */
const LETTER_CLASS: Readonly<Record<string, string>> = {
  // The Uthmani spelling writes some alefs as a dagger alef, alone or on و / ى (ٱلصَّلَوٰةَ).
  'ا': '(?:ء[\\u064B-\\u0652]*ا|[اأإآٱ\\u0670]|[وى]\\u0670)',
  'ء': '[ءأإؤئ\\u0654]',
  'ي': '[يىئی]',
  'ه': '[هة]',
  'و': '[وؤ]',
  'ك': '[كک]',
};
const BETWEEN = '[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u08D3-\\u08FF\\u0640]*';

function letterPattern(char: string): string {
  return LETTER_CLASS[char] ?? char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A regex that finds `core` in a stored text whatever its tashkeel and hamza seats. */
function corePattern(core: string): string {
  return [...core].map(letterPattern).join(BETWEEN);
}

/** UTF-16 [start, end) ranges of `text` that match one of the terms, merged and sorted. */
export function highlightRanges(text: string, terms: readonly ISearchTerm[]): Array<[number, number]> {
  if (terms.length === 0) return [];
  // Longest first: an alternation takes the first that matches, and «صبرا» must win over «صبر».
  const cores = terms.map((term) => term.core).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(cores.map(corePattern).join('|'), 'gu');
  const ranges: Array<[number, number]> = [];
  for (const match of text.matchAll(pattern)) {
    if (match[0].length === 0) continue;
    const start = match.index;
    const end = start + match[0].length;
    const last = ranges.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else ranges.push([start, end]);
  }
  return ranges;
}

/** A short text is shown whole; a long one as a window of about this many characters around its first match. */
export const SNIPPET_LENGTH = 220;
const SNIPPET_LEAD = 70;

export interface ISnippet {
  text: string;
  /** [start, end) ranges inside `text`. */
  highlights: Array<[number, number]>;
  /** The window starts after the text's start (the client shows «…»). */
  clippedStart: boolean;
  clippedEnd: boolean;
}

function snapToSpace(text: string, index: number, direction: -1 | 1): number {
  if (index <= 0) return 0;
  if (index >= text.length) return text.length;
  const found = direction < 0 ? text.lastIndexOf(' ', index) : text.indexOf(' ', index);
  return found < 0 ? index : direction < 0 ? found + 1 : found;
}

export function buildSnippet(text: string, terms: readonly ISearchTerm[]): ISnippet {
  const ranges = highlightRanges(text, terms);
  if (text.length <= SNIPPET_LENGTH) return { text, highlights: ranges, clippedStart: false, clippedEnd: false };
  const first = ranges[0]?.[0] ?? 0;
  const start = snapToSpace(text, first - SNIPPET_LEAD, -1);
  const end = snapToSpace(text, start + SNIPPET_LENGTH, 1);
  return {
    text: text.slice(start, end),
    highlights: ranges
      .filter(([from, to]) => from >= start && to <= end)
      .map(([from, to]) => [from - start, to - start] as [number, number]),
    clippedStart: start > 0,
    clippedEnd: end < text.length,
  };
}
