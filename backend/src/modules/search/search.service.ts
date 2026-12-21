import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  buildSnippet,
  hamzaSpellings,
  MARKS_PATTERN,
  parseSearchQuery,
  type ISearchQuery,
  type ISearchTerm,
} from '../../common/text/search-key.js';
import type { QuoteDto } from '../../common/mappers/quote.mapper.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { GradePolicy } from '../hadith/grade-policy.js';
import { QuotesService } from '../quotes/quotes.service.js';
import type { SearchQueryDto } from './dto/search-query.dto.js';
import type { ISearchData, ISearchMeta, ISearchTextHit, ISearchTopicHit } from './entities/search-hit.entity.js';
import { SearchTopicsService } from './search-topics.service.js';

/** Topics of each kind shown on the «الكل» page; the chip of that kind lists all of them. */
const TOPIC_PREVIEW = 3;
/** A chip of one topic kind lists at most this many. */
const TOPIC_LIST_MAX = 100;
/** A search that runs longer is stopped by the database (a pathological query must not hold a pooled connection). */
const STATEMENT_TIMEOUT_MS = 4000;
/** A hadith or book text shorter than this (as a key) is mostly a chapter title or a cut fragment: it ranks after full texts of its tier. */
const FRAGMENT_KEY_LENGTH = 40;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Keyset position of a text in the ranked list: match tier, key length, id. */
type TCursor = [tier: number, length: number, id: string];

interface IRankedRow {
  id: string;
  tier: number;
  len: number;
  total: number;
}

export function encodeCursor(cursor: TCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export function decodeCursor(value: string): TCursor {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (
      Array.isArray(parsed) && parsed.length === 3 &&
      Number.isInteger(parsed[0]) && Number.isInteger(parsed[1]) &&
      typeof parsed[2] === 'string' && UUID.test(parsed[2])
    ) {
      return parsed as TCursor;
    }
  } catch {
    // fall through to the 400 below
  }
  throw new BadRequestException({ code: 'INVALID_CURSOR', message: 'The search cursor is not valid' });
}

/** One term's condition: a substring (trigram index), or a two-letter whole word after an optional prefix. */
function termSql(term: ISearchTerm): Prisma.Sql {
  if (!term.whole) return Prisma.sql`q."searchKey" LIKE ${`%${term.core}%`}`;
  return Prisma.sql`q."searchKey" ~ ${` [وفبكل]?(ال)?${term.core} `}`;
}

/**
 * The stored text with its marks out and its alefs as typed, for hamzaSpellings: the Uthmani dagger alef reads as ا,
 * the wasla as ا, and ءا (ءَامَنُوا۟) as آ.
 */
const PLAIN_TEXT = Prisma.sql`replace(translate(regexp_replace(replace(q."textAr", U&'\\0670', 'ا'), ${MARKS_PATTERN}, '', 'g'), 'ٱ', 'ا'), 'ءا', 'آ')`;

/**
 * Rank of a text, lower first: the match (0 the whole query stands as whole words; 1 it starts a word; 2 it is
 * inside a word; 3 its words are all there, apart) times 4, plus 2 when a word typed with a hamza seat is spelled
 * otherwise in the text («إيمان» typed, «أيمان» found), plus 1 for a fragment (FRAGMENT_KEY_LENGTH). Then the
 * shorter text (the match is more of it), then the id, so the order is total and a keyset cursor never skips or
 * repeats a text.
 */
function tierSql(phrase: string, spellings: readonly string[]): Prisma.Sql {
  const spelled = spellings.length
    ? Prisma.sql`CASE WHEN ${Prisma.join(spellings.map((word) => Prisma.sql`strpos(${PLAIN_TEXT}, ${word}) > 0`), ' AND ')} THEN 0 ELSE 2 END`
    : Prisma.sql`0`;
  return Prisma.sql`(CASE
    WHEN q."searchKey" LIKE ${`% ${phrase} %`} THEN 0
    WHEN q."searchKey" LIKE ${`% ${phrase}%`} THEN 4
    WHEN q."searchKey" LIKE ${`%${phrase}%`} THEN 8
    ELSE 12 END
    + ${spelled}
    + CASE WHEN q.type <> 'QURAN_VERSE' AND length(q."searchKey") < ${FRAGMENT_KEY_LENGTH} THEN 1 ELSE 0 END)`;
}

export function textHit(dto: QuoteDto, terms: readonly ISearchTerm[]): ISearchTextHit {
  return {
    id: dto.id,
    type: dto.type,
    isAthar: dto.isAthar,
    grade: dto.hadith?.grade ?? null,
    sourceNameAr: dto.source.nameAr,
    sourceName: dto.source.name,
    quran: dto.quran
      ? {
          surahNumber: dto.quran.surahNumber,
          surahNameAr: dto.quran.surahNameAr,
          surahName: dto.quran.surahName,
          ayahNumber: dto.quran.ayahNumber,
        }
      : null,
    reference: dto.hadith?.reference ?? null,
    atharSpeakerAr: dto.atharSpeakerAr,
    snippet: buildSnippet(dto.atharTextAr ?? dto.textAr, terms),
  };
}

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly quotes: QuotesService,
    private readonly topics: SearchTopicsService,
  ) {}

  async search(dto: SearchQueryDto): Promise<{ data: ISearchData; meta: ISearchMeta }> {
    const type = dto.type ?? 'all';
    const limit = dto.limit ?? 20;
    const locale = dto.lang ?? 'ar';
    const query = parseSearchQuery(dto.q);
    const cursor = dto.cursor ? decodeCursor(dto.cursor) : null;
    const textsSearched = query.terms.length > 0;
    const firstPage = cursor === null;
    const wantsTexts = type === 'all' || type === 'texts';
    if (!firstPage && !wantsTexts) {
      throw new BadRequestException({ code: 'INVALID_CURSOR', message: 'Only texts are paged' });
    }

    // A first page always runs the texts query, whatever the chip: its count is the «النصوص» chip's number.
    const [ranked, topics] = await Promise.all([
      textsSearched && (wantsTexts || firstPage) ? this.rankTexts(query, hamzaSpellings(dto.q), cursor, wantsTexts ? limit : 0) : Promise.resolve([]),
      firstPage ? this.topics.match(query) : Promise.resolve(null),
    ]);

    const pageRows = ranked.slice(0, limit);
    const last = pageRows.at(-1);
    const texts = wantsTexts ? await this.textHits(pageRows.map((row) => row.id), query.terms, locale) : [];
    const pick = (list: ISearchTopicHit[] | undefined, kind: typeof type): ISearchTopicHit[] =>
      !list ? [] : type === 'all' ? list.slice(0, TOPIC_PREVIEW) : type === kind ? list.slice(0, TOPIC_LIST_MAX) : [];

    return {
      data: {
        texts,
        goodDeeds: pick(topics?.goodDeeds, 'good-deeds'),
        sins: pick(topics?.sins, 'sins'),
        topics: pick(topics?.topics, 'topics'),
      },
      meta: {
        query: query.phrase,
        type,
        counts: topics
          ? {
              texts: ranked[0]?.total ?? 0,
              goodDeeds: topics.goodDeeds.length,
              sins: topics.sins.length,
              topics: topics.topics.length,
            }
          : null,
        textsSearched,
        nextCursor: wantsTexts && ranked.length > limit && last ? encodeCursor([last.tier, last.len, last.id]) : null,
      },
    };
  }

  /**
   * Ranked ids of the public texts that contain every term, after `cursor`, `limit + 1` rows (the extra one says
   * there is a next page). Each row carries the total count. With limit 0 it returns one row for the count only.
   */
  private async rankTexts(
    query: ISearchQuery,
    spellings: readonly string[],
    cursor: TCursor | null,
    limit: number,
  ): Promise<IRankedRow[]> {
    const match = Prisma.join(query.terms.map(termSql), ' AND ');
    const after = cursor ? Prisma.sql`WHERE (tier, len, id) > (${cursor[0]}, ${cursor[1]}, ${cursor[2]})` : Prisma.empty;
    const [, rows] = await this.prisma.$transaction([
      this.prisma.$executeRawUnsafe(`SET LOCAL statement_timeout = ${STATEMENT_TIMEOUT_MS}`),
      this.prisma.$queryRaw<IRankedRow[]>`
        WITH m AS MATERIALIZED (
          SELECT q.id, ${tierSql(query.phrase, spellings)} AS tier, length(q."searchKey") AS len
          FROM "Quote" q
          WHERE ${match}
            AND ${GradePolicy.readerSql('q', GradePolicy.defaultAllowedGrades())}
        )
        SELECT id, tier, len, (SELECT count(*) FROM m)::int AS total
        FROM m
        ${after}
        ORDER BY tier, len, id
        LIMIT ${Math.max(limit, 1) + 1}
      `,
    ]);
    return rows;
  }

  /** The page's texts in rank order. findPublishedByIds applies the Prisma reader gate once more. */
  private async textHits(ids: string[], terms: readonly ISearchTerm[], locale: 'ar' | 'en'): Promise<ISearchTextHit[]> {
    const dtos = await this.quotes.findPublishedByIds(ids, locale);
    return dtos.map((dto) => textHit(dto, terms));
  }
}
