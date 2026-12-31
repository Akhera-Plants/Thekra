import { Injectable } from '@nestjs/common';
import { HadithGrade, type Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { autoLinkExclusion } from '../classification/public-taxonomy.js';
import { visibleOrigins } from '../classification/reading.js';
import { GradePolicy } from '../hadith/grade-policy.js';
import { PUBLISHED_LINK_REVIEW_STATUS, QuotesService } from './quotes.service.js';

export type QuoteTopicKind = 'good-deed' | 'sin' | 'branch';

export interface QuoteTopicDto {
  kind: QuoteTopicKind;
  /** The topic page's route key: a slug, or the number of a branch. */
  slug: string;
  nameAr: string;
  name: string | null;
  /** Positions in the request's `ids` of the texts this topic's page shows. */
  quotes: number[];
}

export interface QuoteTopicsDataDto {
  topics: QuoteTopicDto[];
  /** Positions in the request's `ids` of the texts that no longer open (unknown, hidden or withdrawn). */
  unpublished: number[];
}

/** The topic fields a listed page has: public, not hidden, and in the catalogue. */
const LISTED = { origin: visibleOrigins(), isHidden: false, isListed: true };
const TOPIC_SELECT = { slug: true, nameAr: true, name: true, taxonomyOrder: true } as const;

/**
 * The topics of many texts at once («المقروء» filters by them). A text is under a topic only when the topic's own page
 * shows it: an accepted link, the same grade and reader rules as `findQuotesForSin` / `…ForGoodDeed` / `…ForBranch`,
 * and a topic of the public catalogue. Nothing is stored: the ids are the caller's read marks.
 */
@Injectable()
export class QuoteTopicsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly quotes: QuotesService,
  ) {}

  async find(requested: readonly string[]): Promise<{ data: QuoteTopicsDataDto }> {
    const ids = requested.map((id) => id.toLowerCase());
    const position = new Map(ids.map((id, index) => [id, index]));
    const asked = { in: [...position.keys()] };
    const shown = this.quotes.buildLinkQuoteFilter({}).quoteFilter;
    const link = { quoteId: asked, reviewStatus: PUBLISHED_LINK_REVIEW_STATUS };

    const [deeds, sins, branches, open] = await Promise.all([
      this.prisma.goodDeedQuote.findMany({
        where: { ...link, ...autoLinkExclusion(), goodDeed: LISTED, quote: { OR: [shown, GradePolicy.weakFadailClause()] } },
        select: {
          quoteId: true,
          quote: { select: { id: true, type: true, grade: true, isAthar: true } },
          goodDeed: { select: TOPIC_SELECT },
        },
      }),
      this.prisma.sinQuote.findMany({
        where: { ...link, ...autoLinkExclusion(), sin: LISTED, quote: shown },
        select: { quoteId: true, sin: { select: TOPIC_SELECT } },
      }),
      this.prisma.imanBranchQuote.findMany({
        where: { ...link, quote: shown },
        select: { quoteId: true, imanBranch: { select: { number: true, titleAr: true, title: true } } },
      }),
      this.prisma.quote.findMany({ where: { AND: [{ id: asked }, opensById()] }, select: { id: true } }),
    ]);

    const topics = new Map<string, QuoteTopicDto & { order: number }>();
    const add = (kind: QuoteTopicKind, topic: { slug: string; nameAr: string; name: string | null; order: number }, quoteId: string) => {
      const key = `${kind}:${topic.slug}`;
      const entry = topics.get(key) ?? { kind, ...topic, quotes: [] };
      entry.quotes.push(position.get(quoteId)!);
      topics.set(key, entry);
    };
    for (const row of deeds) {
      // A weak hadith of the virtues shows under its one good deed only.
      const weak = GradePolicy.weakFadail(row.quote);
      if (weak && weak.deed !== row.goodDeed.slug) continue;
      add('good-deed', topicFields(row.goodDeed), row.quoteId);
    }
    for (const row of sins) add('sin', topicFields(row.sin), row.quoteId);
    for (const { imanBranch: branch, quoteId } of branches) {
      add('branch', { slug: String(branch.number), nameAr: branch.titleAr, name: branch.title, order: branch.number }, quoteId);
    }

    const openIds = new Set(open.map((row) => row.id));
    return {
      data: {
        topics: [...topics.values()]
          .sort((a, b) => a.kind.localeCompare(b.kind) || a.order - b.order || a.slug.localeCompare(b.slug))
          .map(({ order: _order, quotes, ...topic }) => ({ ...topic, quotes: quotes.sort((a, b) => a - b) })),
        unpublished: [...position].filter(([id]) => !openIds.has(id)).map(([, index]) => index),
      },
    };
  }
}

function topicFields(topic: { slug: string; nameAr: string; name: string; taxonomyOrder: number }) {
  return { slug: topic.slug, nameAr: topic.nameAr, name: topic.name || null, order: topic.taxonomyOrder };
}

/** What `GET /quotes/:id` answers with a text: the saved-text gate, and never a fabricated hadith. */
function opensById(): Prisma.QuoteWhereInput {
  return { AND: [GradePolicy.savedClause(), { OR: [{ grade: null }, { grade: { not: HadithGrade.MAWDU } }] }] };
}
