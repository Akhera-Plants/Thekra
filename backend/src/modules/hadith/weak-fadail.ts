import { readTaxonomyFile } from '../taxonomy/taxonomy-files.js';

/**
 * prisma/taxonomy/weak-fadail.yaml: weak hadith the owner allows in the chapters of virtues (2026-12-22), each with the
 * verdict its own book states. Read at run time like hidden-quotes.yaml; nothing is written to the database.
 * GradePolicy alone decides where these texts show.
 */
export type WeakFadailDecision = 'SHOW' | 'HIDE' | null;

export interface WeakFadailRow {
  id: string;
  /** Printed place of the verdict, e.g. «الأذكار، رقم 238». */
  ref: string;
  /** The one good-deed topic the text may show under. */
  deed: string;
  grader: string;
  /** The grader's words, as they stand in the stored text. */
  verdict: string;
  decision: WeakFadailDecision;
}

const LINE =
  /^\s*-\s*\{\s*id:\s*([0-9a-f-]{36})\s*,\s*ref:\s*"([^"]+)"\s*,\s*deed:\s*([a-z0-9-]+)\s*,\s*grader:\s*"([^"]+)"\s*,\s*verdict:\s*"([^"]+)"\s*,\s*decision:\s*([A-Z]*)\s*\}\s*$/;
/** al-Albani's gradings are never published (PROJECT_GUIDE §3.3). */
const REFUSED_GRADER = /لباني/;
/** More than plain weakness: never shown, in virtues or elsewhere. */
const SEVERE = /جد[اًّ]|منكر|موضوع|باطل|متروك|كذ[اّ]?ب|لا أصل/;

export function parseWeakFadail(text: string): WeakFadailRow[] {
  const rows: WeakFadailRow[] = [];
  const seen = new Set<string>();
  for (const line of text.split('\n')) {
    if (!line.trim().startsWith('- {')) continue;
    const match = LINE.exec(line);
    if (!match) throw new Error(`weak-fadail.yaml: bad line ${line.trim().slice(0, 80)}`);
    const [, id, ref, deed, grader, verdict, decision] = match as unknown as [string, string, string, string, string, string, string];
    if (decision !== '' && decision !== 'SHOW' && decision !== 'HIDE') {
      throw new Error(`weak-fadail.yaml: decision must be SHOW, HIDE or empty, got ${decision}`);
    }
    if (seen.has(id)) throw new Error(`weak-fadail.yaml: ${id} is listed twice`);
    if (decision === 'SHOW' && REFUSED_GRADER.test(grader)) throw new Error(`weak-fadail.yaml: ${id} has a grader that is never published`);
    if (decision === 'SHOW' && SEVERE.test(verdict)) throw new Error(`weak-fadail.yaml: ${id} is more than weak`);
    seen.add(id);
    rows.push({ id, ref, deed, grader, verdict, decision: decision === '' ? null : decision });
  }
  return rows;
}

let cached: ReadonlyMap<string, WeakFadailRow> | null = null;

/** The rows that show, by quote id. */
export function shownWeakFadail(): ReadonlyMap<string, WeakFadailRow> {
  cached ??= new Map(
    parseWeakFadail(readTaxonomyFile('weak-fadail.yaml'))
      .filter((row) => row.decision === 'SHOW')
      .map((row) => [row.id, row]),
  );
  return cached;
}
