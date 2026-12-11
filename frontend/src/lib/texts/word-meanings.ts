/**
 * «معاني الكلمات» (GHARIB rows) as term/meaning pairs, so the reader can draw them as a definition list (owner round 7).
 * The stored text is never changed here; when it cannot be split reliably the caller shows it as it is.
 */

export interface WordMeaning {
  term: string;
  meaning: string;
}

/** A term is a word or a short phrase from the text: longer heads are a sentence that happens to hold a colon. */
const TERM_MAX_WORDS = 8;
const TERM_MAX_CHARS = 60;

/** Heads that open an explanation inside a meaning («أي: الملائكة», «وقيل: …»), never a new term. */
const EXPLAINING_HEAD =
  /^(?:و?أي|و?يعني|و?قيل|و?يقال|و?قال|و?المراد|و?المعنى|و?معناه|و?منه|و?مثله|و?نحو|و?انظر|و?كما)$/;

/** In a run-on paragraph a sentence that starts with one of these words continues the meaning before it. */
const EXPLAINING_FIRST_WORD =
  /^(?:و?أي|و?يعني|و?قيل|و?يقال|و?قال|و?المراد|و?المعنى|و?معناه|و?منه|و?مثله|و?نحو|و?انظر|و?كما|و?هو|و?هي|و?هم|و?فيه|و?في)$/;

function splitPair(line: string, strict: boolean): WordMeaning | null {
  const colon = line.indexOf(':');
  if (colon <= 0) return null;
  const term = line.slice(0, colon).trim();
  const meaning = line.slice(colon + 1).trim();
  if (!term || !meaning) return null;
  const words = term.split(/\s+/);
  if (words.length > TERM_MAX_WORDS || term.length > TERM_MAX_CHARS) return null;
  // A full stop, question mark or semicolon ends a sentence: the head is part of a meaning, not a term.
  if (/[.؟?!؛;]/.test(term)) return null;
  if (EXPLAINING_HEAD.test(term)) return null;
  if (strict && (term.includes('،') || EXPLAINING_FIRST_WORD.test(words[0]))) return null;
  return { term, meaning };
}

/** A run-on paragraph cut after each sentence's final mark. */
function sentences(text: string): string[] {
  return text.split(/(?<=[.؟?!])\s+/);
}

/**
 * Splits «جبريل: هو أمين الوحي …\nأهل السماء: أي: الملائكة.» into pairs. Each line (or, in a single paragraph, each
 * sentence) is «term: meaning», cut at its first colon; a line whose head is not a term («أي: …») continues the meaning
 * before it. Returns null when the text does not open with a term or nothing could be split.
 */
export function parseWordMeanings(text: string): WordMeaning[] | null {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  // One paragraph is split by sentence, and then every head must look like a term (no comma, no explaining word).
  const runOn = lines.length === 1;
  const parts = runOn ? sentences(lines[0]) : lines;
  const pairs: WordMeaning[] = [];
  for (const part of parts) {
    const pair = splitPair(part, runOn);
    if (pair) {
      pairs.push(pair);
      continue;
    }
    const last = pairs.at(-1);
    if (!last) return null;
    pairs[pairs.length - 1] = { term: last.term, meaning: `${last.meaning} ${part}` };
  }
  // A single sentence with a colon in a run-on paragraph is not enough to trust the split.
  if (pairs.length === 0 || (runOn && pairs.length === 1 && parts.length > 1)) return null;
  return pairs;
}
