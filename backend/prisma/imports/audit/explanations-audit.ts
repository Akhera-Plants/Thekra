/**
 * Is every stored explanation on its own verse or hadith? Read-only on the database:
 *
 *   pnpm --filter backend import:book audit-explanations
 *
 * Every row the signals of explanation-attachment.ts doubt must be either in prisma/taxonomy/hidden-explanations.yaml
 * (read and hidden) or in reviewed-explanations.tsv (read and right, with a hash of the text that was read). Anything
 * else is printed and the run fails, so an import that brings a new or changed text is read before it is published.
 * A printed line goes to the .tsv as it is once a person has read the text and found it in its place.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ExplanationKind, QuoteType, type PrismaClient } from '@prisma/client';
import { TAFSIR_SOURCE_IDS, explanationKey, hiddenExplanationKeys, sharhKey } from '../../../src/modules/quotes/hidden-explanations.js';
import { PROVIDER, fetchOne } from '../hadeethenc/api.js';
import type { ImportOptions } from '../lib/cli.js';
import {
  arabicStems,
  bestSharhMatch,
  englishStems,
  parseAyahKey,
  quotesAnotherVerseFirst,
  sharhDoubt,
  stemWeights,
  tafsirDoubt,
  verseStems,
  type StemWeight,
  type VerseWords,
} from './explanation-attachment.js';

const REVIEWED_FILE = join(import.meta.dirname, 'reviewed-explanations.tsv');

export interface Doubt {
  key: string;
  hash: string;
  signal: string;
}

export function textHash(...texts: string[]): string {
  return createHash('sha256').update(texts.join('\n')).digest('hex').slice(0, 12);
}

export function reviewedLine(doubt: Pick<Doubt, 'key' | 'hash'>): string {
  return `${doubt.key}\t${doubt.hash}`;
}

export function loadReviewed(): ReadonlySet<string> {
  return new Set(readFileSync(REVIEWED_FILE, 'utf8').split('\n').filter((line) => line && !line.startsWith('#')));
}

/** Not hidden, and not read in this wording. */
export function isUnread(doubt: Doubt, reviewed: ReadonlySet<string>): boolean {
  return !hiddenExplanationKeys().has(doubt.key) && !reviewed.has(reviewedLine(doubt));
}

export interface SharhPair {
  quote: { apiProvider: string | null; externalId: string | null; textAr: string; matnAr: string | null };
  entry: { id: string; hadeeth: string };
}

export function sharhPairKey({ quote, entry }: SharhPair): string {
  return sharhKey(quote.apiProvider, quote.externalId, entry.id);
}

/** Weights over the stored hadith and the HadeethEnc texts together, so both sides count the same words as common. */
export function hadithWeights(
  quotes: ReadonlyArray<{ textAr: string; matnAr: string | null }>,
  entries: ReadonlyArray<{ hadeeth: string }>,
): StemWeight {
  return stemWeights([
    ...quotes.map((quote) => arabicStems(quote.matnAr || quote.textAr)),
    ...entries.map((entry) => arabicStems(entry.hadeeth)),
  ]);
}

export function doubtSharh(pair: SharhPair, weight: StemWeight): Doubt | null {
  const { quote, entry } = pair;
  const texts = [quote.textAr, quote.matnAr].filter((text): text is string => Boolean(text));
  const signal = sharhDoubt(bestSharhMatch(texts, arabicStems(entry.hadeeth), weight));
  if (!signal) return null;
  return { key: sharhPairKey(pair), hash: textHash(...texts, entry.hadeeth), signal };
}

async function loadVerses(prisma: PrismaClient): Promise<Record<string, VerseWords>> {
  const verses = await prisma.quote.findMany({
    where: { type: QuoteType.QURAN_VERSE },
    select: { surahNumber: true, ayahNumber: true, textAr: true, translations: { where: { languageCode: 'en' } } },
  });
  const words = (read: (verse: (typeof verses)[number]) => ReadonlySet<string>): VerseWords => {
    const stems = new Map(verses.map((verse) => [`${verse.surahNumber}:${verse.ayahNumber}`, read(verse)]));
    return { stems, weight: stemWeights([...stems.values()]) };
  };
  return {
    ar: words((verse) => verseStems(verse.textAr)),
    en: words((verse) => englishStems(verse.translations[0]?.text ?? '')),
  };
}

async function auditTafsirs(prisma: PrismaClient): Promise<{ checked: number; doubts: Doubt[] }> {
  const verses = await loadVerses(prisma);
  const rows = await prisma.explanation.findMany({ where: { kind: ExplanationKind.TAFSIR }, orderBy: { id: 'asc' } });
  const doubts: Doubt[] = [];
  for (const row of rows) {
    const range = parseAyahKey(row.ayahKey ?? '');
    const words = verses[row.languageCode];
    const key = explanationKey(row, { apiProvider: null, externalId: null });
    if (!range || !words || !key) throw new Error(`Tafsir row ${row.id} has no usable ayah key or language`);
    const stems = row.languageCode === 'en' ? englishStems(row.text) : verseStems(row.text);
    const isMisquoted = row.sourceId === TAFSIR_SOURCE_IDS['ibn-ashur'] && quotesAnotherVerseFirst(range, row.text);
    const signal = isMisquoted ? 'PRINTED' : tafsirDoubt(range, row.text, stems, words);
    if (signal) doubts.push({ key, hash: textHash(row.text), signal });
  }
  return { checked: rows.length, doubts };
}

async function auditSharh(prisma: PrismaClient): Promise<{ checked: number; doubts: Doubt[] }> {
  const rows = await prisma.explanation.findMany({
    where: { apiProvider: PROVIDER, quote: { OR: [{ apiProvider: null }, { apiProvider: { not: PROVIDER } }] } },
    select: { externalId: true, quote: { select: { apiProvider: true, externalId: true, textAr: true, matnAr: true } } },
    orderBy: { externalId: 'asc' },
  });
  const attached = new Map<string, { quote: SharhPair['quote']; hadeethId: string }>();
  for (const { externalId, quote } of rows) {
    const hadeethId = externalId?.split(':')[0];
    if (quote && hadeethId) attached.set(sharhKey(quote.apiProvider, quote.externalId, hadeethId), { quote, hadeethId });
  }
  const entries = new Map<string, SharhPair['entry']>();
  for (const { hadeethId } of attached.values()) {
    if (entries.has(hadeethId)) continue;
    const entry = await fetchOne(hadeethId, 'ar');
    if (!entry?.hadeeth) throw new Error(`HadeethEnc ${hadeethId} has no text to compare`);
    entries.set(hadeethId, { id: hadeethId, hadeeth: entry.hadeeth });
  }
  const quotes = await prisma.quote.findMany({
    where: { type: QuoteType.HADITH, OR: [{ apiProvider: null }, { apiProvider: { not: PROVIDER } }] },
    select: { textAr: true, matnAr: true },
  });
  const weight = hadithWeights(quotes, [...entries.values()]);
  const doubts = [...attached.values()]
    .map(({ quote, hadeethId }) => doubtSharh({ quote, entry: entries.get(hadeethId)! }, weight))
    .filter((doubt): doubt is Doubt => doubt !== null);
  return { checked: attached.size, doubts };
}

export async function runExplanationsAudit({ prisma }: ImportOptions): Promise<void> {
  const reviewed = loadReviewed();
  const tafsir = await auditTafsirs(prisma);
  const sharh = await auditSharh(prisma);
  const doubts = [...tafsir.doubts, ...sharh.doubts];
  const unread = doubts.filter((doubt) => isUnread(doubt, reviewed));
  for (const doubt of unread) console.log(`${reviewedLine(doubt)}\t# ${doubt.signal}`);
  console.log(
    JSON.stringify({ tafsirRows: tafsir.checked, hadithPairs: sharh.checked, doubted: doubts.length, unread: unread.length }),
  );
  if (unread.length > 0) throw new Error(`${unread.length} explanations must be read before they are published`);
}
