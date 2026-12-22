/**
 * Display-time clean-up of a text's outer quote marks (owner round 5, A-04): some stored texts are wrapped whole in
 * «…» or "…" (the card already says what the text is). Only a pair that wraps the WHOLE text is removed, and only when
 * the marks inside stay balanced, so «قال: «…»» keeps its inner quotation. The data is not changed.
 */

const PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['«', '»'],
  ['"', '"'],
  ['“', '”'],
  ['”', '“'],
];

function balanced(s: string, open: string, close: string): boolean {
  // The same mark opens and closes ("…"): a pair inside cannot be told from two separate quotations, so keep them.
  if (open === close) return !s.includes(open);
  let depth = 0;
  for (const ch of s) {
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

export function stripOuterQuotes(text: string): string {
  let s = text.trim();
  for (let guard = 0; guard < 2; guard += 1) {
    const pair = PAIRS.find(([o, c]) => s.length > 2 && s.startsWith(o) && s.endsWith(c));
    if (!pair) break;
    const inner = s.slice(pair[0].length, s.length - pair[1].length).trim();
    if (!inner || !balanced(inner, pair[0], pair[1])) break;
    s = inner;
  }
  return s;
}

/**
 * The first `maxLines` laid-out lines of a long text, for a collapsed card (round 9 ت-4). A line ends where the layout
 * wrapped it, so the cut falls between words, never inside one. A verse ends on its last whole word with no ellipsis
 * (nothing is added to the Quran); other texts drop the last word of the cut and end in «…», which keeps the mark on
 * the same line. `null` when the text fits.
 */
export function collapsedText(lines: readonly string[], maxLines: number, verse: boolean): string | null {
  if (lines.length <= maxLines) return null;
  const kept = lines.slice(0, maxLines).join('').trimEnd();
  if (verse) return kept;
  const lastSpace = kept.search(/\s\S*$/);
  return `${lastSpace > 0 ? kept.slice(0, lastSpace).trimEnd() : kept}…`;
}

/** «هود: 114» / «Hud 11:114»: the source line under a verse shown on its own (A-16). */
export function verseSourceLine(
  quran: { surahNameAr?: string | null; surahName?: string | null; surahNumber?: number | null; ayahNumber?: number | null } | null | undefined,
  arabicUI: boolean,
): string | null {
  if (!quran) return null;
  const ayah = quran.ayahNumber;
  if (arabicUI) {
    const name = quran.surahNameAr ?? quran.surahName;
    if (!name || !ayah) return null;
    return `${name}: ${ayah}`;
  }
  const name = quran.surahName || quran.surahNameAr;
  if (!name || !quran.surahNumber || !ayah) return null;
  return `${name} ${quran.surahNumber}:${ayah}`;
}

/**
 * One screen-reader label from a card's parts (round 9 ت-23): each part without its closing «.» or «،» (so no «..»),
 * empty parts and a part that repeats the one before left out, joined by the UI language's separator («، » in Arabic).
 */
export function spokenLabel(parts: readonly (string | null | undefined)[], separator: string): string {
  const clean = parts.map((part) => (part ?? '').trim().replace(/[.,،؛;:]+$/u, '').trim()).filter(Boolean);
  return clean.filter((part, i) => part !== clean[i - 1]).join(separator);
}
