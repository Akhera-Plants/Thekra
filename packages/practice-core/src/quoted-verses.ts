/**
 * How a hadith that quotes the Quran is drawn (beta note on Muslim 2785: «…اقرؤوا فلا نقيم لهم يوم القيامة وزنا»
 * read as the Prophet's own words). Shared by the website and the app. The stored text is never changed.
 */

export interface QuoteTextPart {
  text: string;
  /** Verse wording, drawn between ﴿ ﴾ in the Quran face. */
  verse: boolean;
}

/** The round brackets some editions put around a verse («^ ( … ) ^»): ﴿ ﴾ are drawn in their place. */
const VERSE_BRACKETS = /^\^?\s*\(\s*|\s*\)\s*\^?$/g;
/** A verse the edition itself marks with braces («وقوله: {هب لي ملكا} [ص: 35]»). */
const BRACED_VERSE = /\{([^{}]+)\}/g;

/**
 * Splits a hadith for drawing. The verse wordings the API found in it (`quotedVerses`, exact slices of the stored
 * text) and the verses its edition marks with {…} become verse parts, without those brackets; the rest is kept as
 * written.
 */
export function splitQuotedVerses(text: string, quotedVerses: readonly string[] = []): QuoteTextPart[] {
  const ranges: { start: number; end: number; inner: string }[] = [];
  let cursor = 0;
  for (const verse of quotedVerses) {
    const start = text.indexOf(verse, cursor);
    if (start < 0) continue;
    cursor = start + verse.length;
    ranges.push({ start, end: cursor, inner: verse.replace(VERSE_BRACKETS, '') });
  }
  for (const match of text.matchAll(BRACED_VERSE)) {
    const [whole, inner = ''] = match;
    const start = match.index;
    const end = start + whole.length;
    if (ranges.some((range) => start < range.end && end > range.start)) continue;
    ranges.push({ start, end, inner: inner.trim() });
  }
  ranges.sort((a, b) => a.start - b.start);
  const parts: QuoteTextPart[] = [];
  let at = 0;
  for (const range of ranges) {
    if (range.start > at) parts.push({ text: text.slice(at, range.start), verse: false });
    parts.push({ text: range.inner, verse: true });
    at = range.end;
  }
  if (at < text.length) parts.push({ text: text.slice(at), verse: false });
  return parts;
}
