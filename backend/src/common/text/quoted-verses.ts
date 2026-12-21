/**
 * Finds the Quran verses a hadith quotes («…اقرؤوا: فلا نقيم لهم يوم القيامة وزنا»), by matching the hadith's wording
 * against our own Quran text. The stored text is never changed: the caller gets back the exact slices of the hadith
 * that are verse wording, and the reader draws them between ﴿ ﴾.
 *
 * Both texts are compared as a consonant skeleton: no diacritics, no alef or hamza, no spaces, one lam for two. That
 * folds the Uthmani spelling of the mushaf (ٱلصَّلَوٰةَ، ٱلْكِتَـٰبَ، ٱلَّيْلِ، يَـٰٓأَيُّهَا) onto the plain spelling of the
 * hadith books (الصلاة، الكتاب، الليل، يا أيها). A match only counts when a word that announces a verse (قرأ، تلا،
 * نزلت، قوله، قال الله…) stands a few words before it, so a Quranic phrase in the Prophet's own speech is left alone.
 */

export interface QuranVerseText {
  surahNumber: number;
  ayahNumber: number;
  textAr: string;
}

export interface QuranSkeletonIndex {
  /** Every surah's skeleton, in mushaf order, joined by `|` (never a skeleton letter). */
  text: string;
  wordEnds: Set<number>;
  /** Where each verse starts and ends in {@link text}, and where each surah's first verse starts. */
  ayahStarts: Set<number>;
  ayahEnds: Set<number>;
  surahStarts: Set<number>;
  /** First {@link GRAM} letters of the skeleton at each word start → those positions. */
  grams: Map<string, number[]>;
}

const GRAM = 6;
/**
 * The fewest words, and skeleton letters, of a quotation: shorter runs are too common to be one («يوم القيامة على»).
 * A three-word run counts only when it is a whole verse («وأنذر عشيرتك الأقربين») or opens a surah («إذا جاءك
 * المنافقون»), never a phrase like «محمد رسول الله» inside the testimony of faith.
 */
const MIN_WORDS = 4;
const MIN_WORDS_WHOLE = 3;
const MIN_LETTERS = 10;
/** How many words after the announcing word the verse may start («ثم قرأ رسول الله ﷺ: …»). */
const CUE_WINDOW = 8;
/** A mark between two words that ends a quotation: the words after it are the narrator's again. */
const QUOTE_BREAK = /[)\]»”".؟?!:؛;﴾}]/;
/** An Arabic letter (ٱ and the Persian ی and ک included), for the offsets of a word. */
const LETTER = /[\u0621-\u064A\u0671-\u06D3]/;
/** Harakat, dagger alef and the mushaf's small marks. */
const MARK = /[\u064B-\u065F\u0670\u06D6-\u06ED]/;

/** Waw or alef maqsura written with a dagger alef where the plain spelling has an alef (الصلوٰة، التورىٰة). */
const DAGGER_ALEF_WAW = /\u0648[\u064B-\u065F]*\u0670(?=[\u064B-\u065F]*[\u0629\u0627])/g;
const DAGGER_ALEF_YA = /\u0649[\u064B-\u065F]*\u0670(?=[\u064B-\u065F]*[\u0621-\u064A])/g;

/** The consonant skeleton of one word (see the file comment). */
export function verseSkeleton(word: string): string {
  return word
    .replace(DAGGER_ALEF_WAW, '\u0627')
    .replace(DAGGER_ALEF_YA, '\u0627')
    .replace(/[\u06E7\u06CC]/g, '\u064A') // small high ya (إبرٰهـۧم) and the Persian ی → ي
    .replace(/\u06A9/g, '\u0643') // Persian ک → ك
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
    .replace(/[\u0621-\u0627\u0671]/g, '') // every alef and hamza
    .replace(/\u0649/g, '\u064A') // ى → ي
    .replace(/\u0629/g, '\u0647') // ة → ه
    .replace(/[^\u0621-\u064A]/g, '')
    .replace(/\u0644+/g, '\u0644'); // ٱلَّيْل and الليل
}

/** Builds the lookup over the whole mushaf. The verses may come in any order; a verse stored twice counts once. */
export function buildQuranIndex(verses: readonly QuranVerseText[]): QuranSkeletonIndex {
  const sorted = [...verses]
    .sort((a, b) => a.surahNumber - b.surahNumber || a.ayahNumber - b.ayahNumber)
    .filter((verse, i, all) => i === 0 || verse.surahNumber !== all[i - 1].surahNumber || verse.ayahNumber !== all[i - 1].ayahNumber);
  const wordStarts: number[] = [];
  const wordEnds = new Set<number>();
  const ayahStarts = new Set<number>();
  const ayahEnds = new Set<number>();
  const surahStarts = new Set<number>();
  let text = '';
  let surah = 0;
  for (const verse of sorted) {
    if (verse.surahNumber !== surah) {
      if (text) text += '|';
      surah = verse.surahNumber;
    }
    if (verse.ayahNumber === 1) surahStarts.add(text.length);
    ayahStarts.add(text.length);
    for (const word of verse.textAr.split(/\s+/)) {
      const skeleton = verseSkeleton(word);
      if (!skeleton) continue;
      wordStarts.push(text.length);
      text += skeleton;
      wordEnds.add(text.length);
    }
    ayahEnds.add(text.length);
  }
  const grams = new Map<string, number[]>();
  for (const start of wordStarts) {
    const gram = text.slice(start, start + GRAM);
    if (gram.length < GRAM || gram.includes('|')) continue;
    const list = grams.get(gram);
    if (list) list.push(start);
    else grams.set(gram, [start]);
  }
  return { text, wordEnds, ayahStarts, ayahEnds, surahStarts, grams };
}

/** Words that announce a verse. Compared by skeleton, so every spelling of a word folds to one entry. */
const CUES = new Set(
  [
    'قرأ', 'فقرأ', 'وقرأ', 'يقرأ', 'فيقرأ', 'قرأت', 'اقرأ', 'اقرءوا', 'فاقرءوا', 'واقرءوا', 'قرأها', 'فقرأها',
    'تلا', 'فتلا', 'وتلا', 'يتلو', 'تلاها', 'فتلاها',
    'نزلت', 'فنزلت', 'ونزلت', 'أنزلت', 'فأنزلت', 'أنزل', 'فأنزل', 'وأنزل',
    'قوله', 'وقوله', 'لقوله',
  ].map(verseSkeleton),
);
/**
 * Two-word cues: the second word announces a verse when the first is one of its list («قال الله»، «وتصديق ذلك»). Alone,
 * «قال» or «تصديق» says nothing («الإيمان بالله، وتصديق به»).
 */
const CUE_PAIRS = new Map(
  [
    ['الله', ['قال', 'وقال', 'فقال', 'يقول', 'ويقول', 'فيقول', 'قول', 'وقول']],
    ['ذلك', ['تصديق', 'وتصديق', 'مصداق', 'ومصداق']],
  ].map(([second, firsts]) => [verseSkeleton(second as string), new Set((firsts as string[]).map(verseSkeleton))]),
);
/** The basmala alone heads letters and books too («فإذا فيه: بسم الله الرحمن الرحيم، من محمد…»): not drawn as a verse. */
const BASMALA = ['بسم', 'الله', 'الرحمن', 'الرحيم'].map(verseSkeleton).join('');

interface Token {
  /** Offsets of the word's letters in the text, without punctuation around them. */
  start: number;
  end: number;
  skeleton: string;
  /** True when a {@link QUOTE_BREAK} mark stands between this word and the one before it. */
  breakBefore: boolean;
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(/\S+/g)) {
    const raw = match[0];
    const first = raw.search(LETTER);
    if (first < 0) continue;
    const skeleton = verseSkeleton(raw);
    if (!skeleton) continue;
    let last = raw.length;
    while (last > first && !LETTER.test(raw[last - 1]) && !MARK.test(raw[last - 1])) last -= 1;
    const start = match.index + first;
    const previous = tokens.at(-1);
    const breakBefore = previous ? QUOTE_BREAK.test(text.slice(previous.end, start)) : false;
    tokens.push({ start, end: match.index + last, skeleton, breakBefore });
  }
  return tokens;
}

function isCue(tokens: readonly Token[], index: number): boolean {
  const word = tokens[index].skeleton;
  if (CUES.has(word)) return true;
  const firsts = CUE_PAIRS.get(word);
  return Boolean(firsts && index > 0 && firsts.has(tokens[index - 1].skeleton));
}

/** The last token index of the longest verse match that starts at token `from`, or -1. */
function longestMatch(tokens: readonly Token[], from: number, index: QuranSkeletonIndex): number {
  const ends: number[] = [];
  let hadith = '';
  for (let i = from; i < tokens.length; i += 1) {
    if (i > from && tokens[i].breakBefore) break;
    hadith += tokens[i].skeleton;
    ends.push(hadith.length);
  }
  const positions = index.grams.get(hadith.slice(0, GRAM));
  if (!positions) return -1;
  let best = -1;
  for (const position of positions) {
    let length = 0;
    while (length < hadith.length && hadith[length] === index.text[position + length]) length += 1;
    for (let word = ends.length - 1; word > best && word + 1 >= MIN_WORDS_WHOLE; word -= 1) {
      const end = position + ends[word];
      if (ends[word] > length || ends[word] < MIN_LETTERS || !index.wordEnds.has(end)) continue;
      const whole = index.surahStarts.has(position) || (index.ayahStarts.has(position) && index.ayahEnds.has(end));
      if (word + 1 < MIN_WORDS && !whole) continue;
      best = word;
      break;
    }
  }
  return best < 0 ? -1 : from + best;
}

/**
 * The slice from `start` to `end`, taking in a pair of round brackets that encloses it exactly («قال: (…)», or the
 * «^ ( … ) ^» of some editions), so the reader draws ﴿ ﴾ in their place instead of beside them.
 */
function withEnclosingBrackets(text: string, start: number, end: number): string {
  const before = /(?:\^\s*)?\(\s*$/.exec(text.slice(Math.max(0, start - 4), start));
  const after = /^\s*\)(?:\s*\^)?/.exec(text.slice(end, end + 4));
  if (!before || !after) return text.slice(start, end);
  return text.slice(start - before[0].length, end + after[0].length);
}

/**
 * The verse wordings quoted inside `text`, as exact slices of it, in reading order. Empty when the text already marks
 * its verses ({…} or ﴿…﴾) or quotes none.
 */
export function findQuotedVerses(text: string, index: QuranSkeletonIndex): string[] {
  if (/[{﴿]/.test(text)) return [];
  const tokens = tokenize(text);
  const found: string[] = [];
  let cursor = 0;
  while (cursor < tokens.length) {
    if (!isCue(tokens, cursor)) {
      cursor += 1;
      continue;
    }
    let next = cursor + 1;
    const windowEnd = Math.min(tokens.length, cursor + 1 + CUE_WINDOW);
    for (let from = cursor + 1; from < windowEnd; from += 1) {
      let last = longestMatch(tokens, from, index);
      if (last < 0) continue;
      // The announcing word may itself be verse wording («إن الذين يكتمون ما أنزل الله…»): take in the words before.
      let start = from;
      for (let earlier = from - 1; earlier >= Math.max(0, from - CUE_WINDOW); earlier -= 1) {
        if (tokens[earlier + 1].breakBefore || longestMatch(tokens, earlier, index) < last) break;
        start = earlier;
      }
      // Verses recited one after another («بسم الله الرحمن الرحيم إنا أعطيناك الكوثر…») make one quotation.
      for (let more = last + 1; more < tokens.length && !tokens[more].breakBefore; ) {
        const chained = longestMatch(tokens, more, index);
        if (chained < 0) break;
        last = chained;
        more = chained + 1;
      }
      const skeleton = tokens.slice(start, last + 1).map((token) => token.skeleton).join('');
      if (skeleton !== BASMALA) found.push(withEnclosingBrackets(text, tokens[start].start, tokens[last].end));
      next = last + 1;
      break;
    }
    cursor = next;
  }
  return found;
}

/** A cheap first test: false when `text` cannot hold a quoted verse, so the Quran index need not be loaded. */
export function mayQuoteVerse(text: string): boolean {
  if (/[{﴿]/.test(text)) return false;
  const tokens = tokenize(text);
  return tokens.some((_, i) => isCue(tokens, i));
}
