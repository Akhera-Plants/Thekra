import { GradeSource, HadithGrade, Prisma, type QuoteOrigin, type QuoteType, type SourceType, type TagCategory, type TextSource } from '@prisma/client';
import { GradePolicy, isArnautGradeSource } from '../../modules/hadith/grade-policy.js';
import { STRONG_MATCH_SCORE } from '../text/match-score.js';
import { startsWithNarratorLead } from '../text/matn.js';
import { normalizeMatn } from '../text/normalize-matn.js';
import { formatPrintedReference } from '../text/printed-reference.js';

export const sahihaynMatchInclude = {
  where: { decision: { not: 'REJECTED' as const }, score: { gte: STRONG_MATCH_SCORE } },
  orderBy: { score: 'desc' as const },
  take: 1,
  include: { referenceHadith: { select: { matnText: true } } },
} satisfies Prisma.Quote$matchesArgs;

/** Canonical include for every Quote → QuoteDto projection. */
export const quoteIncludeForDto = {
  source: true,
  translations: true,
  tags: { include: { tag: true } },
  matches: sahihaynMatchInclude,
} satisfies Prisma.QuoteInclude;

/** Detail include: same projection plus related sin / good-deed links. */
export const quoteDetailIncludeForDto = {
  source: true,
  translations: true,
  tags: { include: { tag: true } },
  matches: sahihaynMatchInclude,
  sinLinks: {
    include: {
      sin: { select: { slug: true, name: true, nameAr: true } },
    },
  },
  goodDeedLinks: {
    include: {
      goodDeed: {
        select: { slug: true, name: true, nameAr: true },
      },
    },
  },
} satisfies Prisma.QuoteInclude;

/** `searchKey` is omitted by PrismaService (src/prisma/prisma.service.ts). */
export type QuoteRowForDto = Prisma.QuoteGetPayload<{
  include: typeof quoteIncludeForDto;
  omit: { searchKey: true };
}>;

export type QuoteDetailRowForDto = Prisma.QuoteGetPayload<{
  include: typeof quoteDetailIncludeForDto;
  omit: { searchKey: true };
}>;

export interface QuoteSourceDto {
  id: string;
  name: string;
  nameAr: string | null;
  type: SourceType;
  author: string | null;
  authorAr: string | null;
  isExternalApi: boolean;
  apiProvider: string | null;
}

export interface QuoteTagDto {
  id: string;
  slug: string;
  name: string;
  nameAr: string | null;
  category: TagCategory;
}

export interface QuoteDto {
  id: string;
  type: QuoteType;
  origin: QuoteOrigin;
  textAr: string;
  translation: { languageCode: string; text: string } | null;
  quran: {
    surahNumber: number | null;
    surahName: string | null;
    surahNameAr: string | null;
    ayahNumber: number | null;
  } | null;
  hadith: {
    narrator: string | null;
    narratorAr: string | null;
    grade: HadithGrade | null;
    reference: string | null;
    /** True when the public grade is a sunan tahqiq, not Bukhari or Muslim. */
    outsideSahihayn: boolean;
  } | null;
  book: {
    bookTitle: string | null;
    author: string | null;
    pageOrChapter: string | null;
  } | null;
  /** Printed location in the cited edition. Nulls when the edition has no page. */
  citation: {
    volume: string | null;
    page: string | null;
    gradeAuthority: string | null;
    gradeReference: string | null;
    /** Second provenance line (e.g. Shu'ab when the matn is a Sahihayn match). */
    alsoIn: string | null;
  };
  source: QuoteSourceDto;
  tags: QuoteTagDto[];
  textSource: TextSource;
  textVerifiedAt: Date | null;
  /** Athar (Companion/Successor saying). Never mixed with hadith grades. */
  isAthar: boolean;
  atharSpeakerKey: string | null;
  atharSpeakerAr: string | null;
  /** Clean story (no chain). Null when the row is not a kept athar. */
  atharTextAr: string | null;
  atharAttributionKind: 'SAID' | 'NARRATED' | null;
  external: { apiProvider: string | null; externalId: string | null } | null;
  /**
   * A hadith only: the verse wordings it quotes, as exact slices of `textAr`, in reading order. Filled on the way out by
   * `QuotedVersesInterceptor`; absent when the hadith quotes none.
   */
  quotedVerses?: string[];
  isFavorite?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * The reviewed context batch (owner, 2026-11-25): each matnAr it wrote is a literal slice of the matched Sahihayn
 * entry, from the Companion to the end of the narration, checked by a person. It is shown as written, even where it
 * opens with the Companion's name instead of «عن» or drops an editorial tail the reference matn still carries.
 */
export const REVIEWED_CONTEXT_BATCH = '2026-11-hadith-context';

/** Words compared at the end of a text: enough to tell two wordings of a narration apart. */
const TAIL_WORDS = 8;

/**
 * True when `text` is the matched Sahihayn narration with its narrator lead («عن جابر أن رسول الله ﷺ …», as
 * the context fix writes it into matnAr): it opens with a narrator lead, is longer than the reference matn,
 * and ends with the same words. The book's own wording (a Shu'ab or Adhkar matnAr) is not.
 */
export function carriesReferenceMatn(text: string, referenceMatn: string): boolean {
  const words = normalizeMatn(text).split(' ').filter(Boolean);
  const reference = normalizeMatn(referenceMatn).split(' ').filter(Boolean);
  const tail = reference.slice(-TAIL_WORDS).join(' ');
  // A reference matn an old split left as chain («ا حدثنا يحيى …») is longer than its context text.
  const chainLed = reference.slice(0, 3).some((word) => /^و?(?:حدثنا|حدثني|اخبرنا|اخبرني)$/.test(word));
  return tail.length > 0
    && (words.length >= reference.length + 2 || chainLed)
    && words.join(' ').endsWith(tail)
    && startsWithNarratorLead(text);
}

/** The printed footnote numbers of the edition («(1)») point at notes the reader does not have. */
function withoutFootnoteNumbers(text: string): string {
  return text.replace(/\s*\(\d{1,2}\)/g, '').replace(/\s+([،.؛])/g, '$1').replace(/\s+/g, ' ').trim();
}

function publicTextAr(row: QuoteRowForDto): string {
  if (row.isAthar && row.atharTextAr && row.atharTextAr.trim().length > 0) {
    return row.atharTextAr.trim();
  }
  // A weak hadith of the virtues is shown with its book's own words: who narrated it, and that it is weak.
  if (GradePolicy.weakFadail(row)) return withoutFootnoteNumbers(row.textAr);
  if (row.gradeSource === GradeSource.AUTO_SAHIHAYN) {
    // The grade is Bukhari's or Muslim's, so is the wording. A stored matnAr that is the matched narration with
    // its narrator lead wins over the bare (cut) reference matn; the book's own wording (a Shu'ab or Adhkar
    // matnAr) does not replace the Sahihayn text.
    const reference = row.matches[0]?.referenceHadith.matnText.trim() ?? '';
    const own = row.matnAr?.trim() ?? '';
    const reviewed = row.importBatch === REVIEWED_CONTEXT_BATCH;
    if (own && (reviewed || !reference || carriesReferenceMatn(own, reference))) return own;
    return reference || own || row.textAr;
  }
  // Shu'ab (and any row with a stored matn): never show the chain publicly.
  if (row.matnAr && row.matnAr.trim().length > 0) return row.matnAr.trim();
  return row.textAr;
}

function shuabAlsoIn(row: QuoteRowForDto, locale: 'ar' | 'en'): string | null {
  if (row.apiProvider !== 'book:shuab-iman') return null;
  if (
    row.gradeSource !== GradeSource.AUTO_SAHIHAYN &&
    !isArnautGradeSource(row.gradeSource) &&
    row.gradeSource !== GradeSource.HADEETHENC
  ) {
    return null;
  }
  const number = row.referenceNumber;
  if (locale === 'en') {
    return number == null
      ? "Also in Bayhaqi's Shu'ab al-Iman"
      : `Also in Bayhaqi's Shu'ab al-Iman, no. ${number}`;
  }
  return number == null
    ? 'ورد في الجامع لشعب الإيمان للبيهقي'
    : `ورد في الجامع لشعب الإيمان للبيهقي، رقم ${number}`;
}

/**
 * A text the owner took from a lecture (`apiProvider` `lecture:*`, e.g. the batch 2026-10-anas-habits). The lecture
 * is how the text was found, not its source: the public card shows no source, episode or grader for it (owner
 * decision 2026-10-29).
 */
function isLectureCitation(row: Pick<QuoteRowForDto, 'apiProvider'>): boolean {
  return row.apiProvider?.startsWith('lecture:') ?? false;
}

/**
 * The one part of a lecture citation that stays public: a text reported by its meaning is never shown as the
 * Prophet's ﷺ wording (PROJECT_GUIDE §3.12). The import writes «رواه بمعناه…» for those; who said it is dropped.
 */
function lectureWordingNote(row: Pick<QuoteRowForDto, 'gradeReference'>, locale: 'ar' | 'en'): string | null {
  if (!row.gradeReference?.startsWith('رواه بمعناه')) return null;
  return locale === 'ar' ? 'رُوي بالمعنى' : 'Reported by meaning';
}

export function mapQuoteToDto(
  row: QuoteRowForDto,
  locale: 'ar' | 'en',
): QuoteDto {
  const lecture = isLectureCitation(row);
  const weakFadail = GradePolicy.weakFadail(row);
  const translation =
    locale === 'ar'
      ? null
      : (row.translations.find((t) => t.languageCode === locale) ?? null);

  return {
    id: row.id,
    type: row.type,
    origin: row.origin,
    textAr: publicTextAr(row),
    translation: translation
      ? { languageCode: translation.languageCode, text: translation.text }
      : null,
    quran:
      row.type === 'QURAN_VERSE'
        ? {
            surahNumber: row.surahNumber,
            surahName: row.surahName,
            surahNameAr: row.surahNameAr,
            ayahNumber: row.ayahNumber,
          }
        : null,
    hadith:
      row.type === 'HADITH'
        ? {
            narrator: row.narrator,
            narratorAr: row.narratorAr,
            // Athar never carry a hadith grade on the public card.
            grade: row.isAthar ? null : weakFadail ? HadithGrade.DAIF : row.grade,
            reference: lecture ? null : formatPrintedReference({
              locale,
              workAr: row.source.nameAr,
              workEn: row.source.name,
              referenceNumber: row.referenceNumber,
              referenceLabel: row.referenceLabel,
            }),
            outsideSahihayn: isArnautGradeSource(row.gradeSource),
          }
        : null,
    book:
      row.type === 'BOOK_EXCERPT' || row.type === 'SCHOLAR_QUOTE'
        ? {
            bookTitle: row.bookTitle,
            author: row.author,
            pageOrChapter: row.pageOrChapter,
          }
        : null,
    citation: {
      volume: row.volume,
      page: row.page,
      gradeAuthority: row.isAthar || lecture ? null : (weakFadail?.grader ?? row.gradeAuthority),
      gradeReference: row.isAthar ? null : lecture ? lectureWordingNote(row, locale) : (weakFadail?.ref ?? row.gradeReference),
      alsoIn: shuabAlsoIn(row, locale),
    },
    source: {
      id: row.source.id,
      name: lecture ? '' : row.source.name,
      nameAr: lecture ? null : row.source.nameAr,
      type: row.source.type,
      author: lecture ? null : row.source.author,
      authorAr: lecture ? null : row.source.authorAr,
      isExternalApi: row.source.isExternalApi,
      apiProvider: row.source.apiProvider,
    },
    tags: row.tags.map(({ tag }) => ({
      id: tag.id,
      slug: tag.slug,
      name: tag.name,
      nameAr: tag.nameAr,
      category: tag.category,
    })),
    textSource: row.textSource,
    textVerifiedAt: row.textVerifiedAt,
    isAthar: row.isAthar,
    atharSpeakerKey: row.atharSpeakerKey,
    atharSpeakerAr: row.atharSpeakerAr,
    atharTextAr: row.atharTextAr,
    atharAttributionKind: row.atharAttributionKind,
    external:
      row.origin === 'API_CACHED'
        ? { apiProvider: row.apiProvider, externalId: row.externalId }
        : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
