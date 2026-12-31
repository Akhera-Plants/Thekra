import { readTaxonomyFile } from '../taxonomy/taxonomy-files.js';

/**
 * prisma/taxonomy/hidden-explanations.yaml: stored explanations that sit on another verse or hadith than their own
 * (explanations audit, 2026-12-22). Hidden from every public read unless a reviewer writes SHOW. Nothing is written
 * to the database: QuotesService.publicExplanationRows drops these rows, so an explanation section with nothing left
 * is not returned at all. The importers read the same list, so a listed one is not attached again.
 */
export const TAFSIR_SOURCE_IDS = {
  mukhtasar: '10000000-0000-4000-8000-000000000025', // المختصر في تفسير القرآن الكريم
  sadi: '10000000-0000-4000-8000-000000000013', // تفسير السعدي
  'ibn-ashur': '10000000-0000-4000-8000-000000000014', // التحرير والتنوير
  'ibn-kathir': '10000000-0000-4000-8000-000000000024', // Ibn Kathir (Abridged), English
} as const;

export type TafsirSlug = keyof typeof TAFSIR_SOURCE_IDS;

export interface HiddenExplanationRow {
  /** tafsirKey() or sharhKey(). */
  key: string;
  verdict: string;
  reason: string;
  decision: 'SHOW' | 'HIDE' | null;
}

const REVIEW = String.raw`verdict:\s*(WRONG|MISLEADING|EMPTY|UNSURE)\s*,\s*reason:\s*"([^"]+)"\s*,\s*decision:\s*(SHOW|HIDE|)\s*\}\s*$`;
const TAFSIR_LINE = new RegExp(String.raw`^\s*-\s*\{\s*source:\s*([a-z-]+)\s*,\s*lang:\s*(ar|en)\s*,\s*ayah:\s*"(\d+:\d+(?:-\d+)?)"\s*,\s*${REVIEW}`);
const SHARH_LINE = new RegExp(String.raw`^\s*-\s*\{\s*text:\s*"([^"\s]+ [^"]+)"\s*,\s*hadeethenc:\s*(\d+)\s*,\s*${REVIEW}`);
const HADEETHENC = 'hadeethenc.com';

export function tafsirKey(sourceId: string, languageCode: string, ayahKey: string): string {
  return `${sourceId} ${languageCode} ${ayahKey}`;
}

/** The hadith by its own stable reference (provider and number there), and the HadeethEnc entry put on it. */
export function sharhKey(apiProvider: string | null, externalId: string | null, hadeethId: string): string {
  return `${apiProvider} ${externalId} ~ ${hadeethId}`;
}

function parseLine(line: string): HiddenExplanationRow {
  const tafsir = TAFSIR_LINE.exec(line);
  const sharh = tafsir ? null : SHARH_LINE.exec(line);
  const match = tafsir ?? sharh;
  const sourceId = tafsir ? TAFSIR_SOURCE_IDS[tafsir[1] as TafsirSlug] : null;
  if (!match || sourceId === undefined) throw new Error(`hidden-explanations.yaml: bad line ${line.trim().slice(0, 100)}`);
  const [verdict, reason, decision] = match.slice(-3) as [string, string, 'SHOW' | 'HIDE' | ''];
  const key = sourceId ? tafsirKey(sourceId, match[2]!, match[3]!) : `${match[1]} ~ ${match[2]}`;
  return { key, verdict, reason, decision: decision === '' ? null : decision };
}

export function parseHiddenExplanations(text: string): HiddenExplanationRow[] {
  const rows = text.split('\n').filter((line) => line.trim().startsWith('- {')).map(parseLine);
  const seen = new Set<string>();
  for (const { key } of rows) {
    if (seen.has(key)) throw new Error(`hidden-explanations.yaml: ${key} is listed twice`);
    seen.add(key);
  }
  return rows;
}

let cached: ReadonlySet<string> | null = null;

/** Keys hidden from readers: listed and not reviewed SHOW. */
export function hiddenExplanationKeys(): ReadonlySet<string> {
  cached ??= new Set(
    parseHiddenExplanations(readTaxonomyFile('hidden-explanations.yaml'))
      .filter((row) => row.decision !== 'SHOW')
      .map((row) => row.key),
  );
  return cached;
}

export interface StoredExplanation {
  sourceId: string;
  languageCode: string;
  ayahKey: string | null;
  apiProvider: string | null;
  externalId: string | null;
}

/** The list key of a stored row, or null for a kind of row the list does not cover. */
export function explanationKey(
  row: StoredExplanation,
  quote: { apiProvider: string | null; externalId: string | null },
): string | null {
  if (row.ayahKey) return tafsirKey(row.sourceId, row.languageCode, row.ayahKey);
  // HadeethEnc rows are stored as `<entry id>:<language>:<kind>:<quote id>` (imports/hadeethenc/import.ts).
  const hadeethId = row.apiProvider === HADEETHENC ? row.externalId?.split(':')[0] : undefined;
  return hadeethId ? sharhKey(quote.apiProvider, quote.externalId, hadeethId) : null;
}

export function isHiddenExplanation(
  row: StoredExplanation,
  quote: { apiProvider: string | null; externalId: string | null },
): boolean {
  const key = explanationKey(row, quote);
  return key !== null && hiddenExplanationKeys().has(key);
}

const NEXT_SURAH_HEADING =
  /(?:حقوق الطبع محفوظة[^#]{0,80})?(?:بسم الله الرحمن الرحيم\s*)?##\s*[|$]?\s*(\d+)\s*-\s*سورة/g;

/** «[10] ## |» at the end of a passage: the printed numbers of the passage after it, then the edition's page mark. */
const NEXT_AYAH_MARK = /\[(\d+)(?:\s*[-،]\s*\d+)?\]\s*(?=##)/g;
const PAGE_MARK = /\s*##\s*[|$]*\s*/g;

/**
 * Ibn Ashur as the reader sees it, without what the digital copy left in his text. The passages that close a surah run
 * on into the introduction of the next one (113 rows), which belongs to no verse of this surah, so it is cut; and the
 * page marks (2,430 rows) go. The importer applies it too, so the stored text of a new import is clean.
 */
export function readableAshur(row: { sourceId: string; ayahKey: string | null; text: string }): string {
  if (row.sourceId !== TAFSIR_SOURCE_IDS['ibn-ashur'] || !row.ayahKey) return row.text;
  const [surah, ayahs = ''] = row.ayahKey.split(':');
  const nextSurah = Number(surah) + 1;
  const nextAyah = Number(ayahs.split('-').at(-1)) + 1;
  const intro = [...row.text.matchAll(NEXT_SURAH_HEADING)].find((heading) => Number(heading[1]) === nextSurah);
  return row.text
    .slice(0, intro?.index)
    .replace(NEXT_AYAH_MARK, (mark, first: string) => (Number(first) === nextAyah ? '' : mark))
    .replace(PAGE_MARK, ' ')
    .trim();
}
