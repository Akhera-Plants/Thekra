/**
 * Signals that a stored explanation sits on another verse or hadith than its own. Each is a signal for a reader,
 * not a verdict: explanations-audit.ts lists what they flag, and a person decides. The HadeethEnc importer refuses an
 * automatic match on the same signals until the pair has been read.
 */
import { arabicWords } from '../translations/match.js';

/** How much a word says about which text this is: 0 for the words most narrations share («نهى»، «رأيت»، «النبي»). */
export type StemWeight = (stem: string) => number;

export interface StemMatch {
  /** Weight of the shared stems over the weight of the lighter side, 0..1. */
  share: number;
  /** Total weight of the shared stems: two short texts can share every word and still say nothing. */
  shared: number;
  /** Heavy stems of the lighter side that the other side has in no spelling: «قام» where the other says «صام». */
  missing: string[];
}

/** Below these two texts are not shown to be one hadith (calibrated on 4,101 attached pairs, 2026-12-22). */
const MIN_SHARE = 0.7;
const MIN_SHARED_WEIGHT = 8;
/** A verse this little covered by its tafsir, while a neighbour is covered better by the margin, is doubted. */
const LOW_COVER = 0.35;
const NEIGHBOUR_MARGIN = 0.1;
/** Doubted whatever the neighbours say. */
const NO_COVER = 0.05;
/** Verses looked at on each side: shifts in the published editions reach four verses. */
const NEIGHBOURS = 4;
/** A verse lighter than this («الم») has no words to compare. */
const MIN_VERSE_WEIGHT = 3;
/** A missing stem lighter than this is a formula word or a common narrator. */
const HEAVY_STEM = 2;
/** Share of common letter pairs above which two stems are one word («صام» and «قام» share exactly half). */
const SAME_SPELLING = 0.5;
/** Weight every stem loses, so that words found in more than about a third of the texts count for nothing. */
const COMMON_WORD = 1;

const PREFIX = /^(?:وال|فال|بال|كال|لل|ال|و|ف|ب|ل|ك)(?=..)/;
const SUFFIX = /(?:هما|هم|ها|هن|كم|نا|ون|ين|ان|ات|وا|ه|ي|ك|ا)$/;

/** Light stems, for comparison only. */
export function arabicStems(text: string): Set<string> {
  const plain = text.replace(/ﷺ/g, ' ').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  return new Set([...arabicWords(plain)].map((word) => {
    const bare = word.replace(PREFIX, '');
    return bare.length > 3 ? bare.replace(SUFFIX, '') : bare;
  }));
}

/** The Uthmani text drops alifs that a modern text writes, so verses are compared without them. */
export function verseStems(text: string): Set<string> {
  return new Set([...arabicStems(text)].map((stem) => stem.replace(/ا/g, '')).filter((stem) => stem.length > 1));
}

export function englishStems(text: string): Set<string> {
  const words = text.normalize('NFKD').replace(/[\u0300-\u036f'’`]/g, '').toLowerCase().match(/[a-z]+/g) ?? [];
  return new Set(words.filter((word) => word.length > 2).map((word) => word.slice(0, 6)));
}

export function stemWeights(texts: ReadonlyArray<ReadonlySet<string>>): StemWeight {
  const frequency = new Map<string, number>();
  for (const text of texts) for (const stem of text) frequency.set(stem, (frequency.get(stem) ?? 0) + 1);
  return (stem) => Math.max(0, Math.log(texts.length / (1 + (frequency.get(stem) ?? 0))) - COMMON_WORD);
}

function totalWeight(stems: Iterable<string>, weight: StemWeight): number {
  let total = 0;
  for (const stem of stems) total += weight(stem);
  return total;
}

function pairsOfLetters(word: string): string[] {
  return [...word.slice(0, -1)].map((letter, index) => letter + word[index + 1]);
}

function isSameWord(left: string, right: string): boolean {
  if (left.includes(right) || right.includes(left)) return true;
  const a = pairsOfLetters(left);
  const b = pairsOfLetters(right);
  return (2 * a.filter((pair) => b.includes(pair)).length) / Math.max(a.length + b.length, 1) > SAME_SPELLING;
}

export function matchStems(left: ReadonlySet<string>, right: ReadonlySet<string>, weight: StemWeight): StemMatch {
  const isLeftLighter = totalWeight(left, weight) <= totalWeight(right, weight);
  const [lighter, heavier] = isLeftLighter ? [left, right] : [right, left];
  const shared = totalWeight([...lighter].filter((stem) => heavier.has(stem)), weight);
  const lighterWeight = totalWeight(lighter, weight);
  return {
    share: lighterWeight > 0 ? shared / lighterWeight : 0,
    shared,
    missing: [...lighter].filter(
      (stem) => weight(stem) > HEAVY_STEM && !heavier.has(stem) && ![...heavier].some((other) => isSameWord(stem, other)),
    ),
  };
}

export type SharhDoubt = 'THIN' | 'SWAP';

/** THIN: too little in common beyond the words all narrations share. SWAP: a telling word is replaced by another. */
export function sharhDoubt(match: StemMatch): SharhDoubt | null {
  if (match.share < MIN_SHARE || match.shared < MIN_SHARED_WEIGHT) return 'THIN';
  return match.missing.length > 0 ? 'SWAP' : null;
}

/** A stored hadith has its whole text and sometimes its matn alone; the better of the two is compared. */
export function bestSharhMatch(texts: readonly string[], entry: ReadonlySet<string>, weight: StemWeight): StemMatch {
  return texts
    .map((text) => matchStems(arabicStems(text), entry, weight))
    .reduce((best, next) => (next.share > best.share || (next.share === best.share && next.shared > best.shared) ? next : best));
}

export interface VerseRange {
  surah: number;
  start: number;
  end: number;
}

export function parseAyahKey(key: string): VerseRange | null {
  const match = /^(\d+):(\d+)(?:-(\d+))?$/.exec(key);
  return match ? { surah: Number(match[1]), start: Number(match[2]), end: Number(match[3] ?? match[2]) } : null;
}

/** The printed verse number a text opens with («4. They believe…», «3 - 4 - …»): its own, another verse's, or none. */
export function printedVerse(range: VerseRange, text: string): 'OWN' | 'OTHER' | null {
  const printed = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*[.\-]/.exec(text);
  if (!printed) return null;
  const first = Number(printed[1]);
  const last = Number(printed[2] ?? printed[1]);
  return last < range.start || first > range.end ? 'OTHER' : 'OWN';
}

/** Ibn Ashur's passages open by quoting their verses, each closed by its number: «… (255)». The first must be its own. */
export function quotesAnotherVerseFirst(range: VerseRange, text: string): boolean {
  const quoted = /\((\d+)\)/.exec(text);
  return !quoted || Number(quoted[1]) !== range.start;
}

/** «×», «-»: a row with nothing to read. */
export function hasNoWords(text: string): boolean {
  return !/\p{L}/u.test(text);
}

/** The words of each verse in one language, by `surah:ayah`, and their weights. */
export interface VerseWords {
  stems: ReadonlyMap<string, ReadonlySet<string>>;
  weight: StemWeight;
}

/** Share of the verse's telling words found in the text; null when the verse has too few to judge. */
function verseCover(verse: ReadonlySet<string> | undefined, text: ReadonlySet<string>, weight: StemWeight): number | null {
  const total = verse ? totalWeight(verse, weight) : 0;
  if (!verse || total <= MIN_VERSE_WEIGHT) return null;
  return totalWeight([...verse].filter((stem) => text.has(stem)), weight) / total;
}

export type TafsirDoubt = 'EMPTY' | 'PRINTED' | 'NEIGHBOUR' | 'NO_COVER';

export function tafsirDoubt(range: VerseRange, text: string, stems: ReadonlySet<string>, verses: VerseWords): TafsirDoubt | null {
  if (hasNoWords(text)) return 'EMPTY';
  const printed = printedVerse(range, text);
  if (printed) return printed === 'OTHER' ? 'PRINTED' : null;

  const own: number[] = [];
  const near: number[] = [];
  for (let ayah = range.start - NEIGHBOURS; ayah <= range.end + NEIGHBOURS; ayah += 1) {
    const cover = verseCover(verses.stems.get(`${range.surah}:${ayah}`), stems, verses.weight);
    if (cover !== null) (ayah >= range.start && ayah <= range.end ? own : near).push(cover);
  }
  if (own.length === 0) return null;
  const best = Math.max(...own);
  if (best < LOW_COVER && Math.max(0, ...near) - best > NEIGHBOUR_MARGIN) return 'NEIGHBOUR';
  return best < NO_COVER ? 'NO_COVER' : null;
}
