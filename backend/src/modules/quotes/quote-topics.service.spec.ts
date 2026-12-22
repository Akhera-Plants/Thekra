import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { shownWeakFadail } from '../hadith/weak-fadail.js';
import { QUOTE_TOPICS_MAX_BYTES, QUOTE_TOPICS_MAX_IDS, QuoteTopicsDto } from './dto/quote-topics.dto.js';
import { QuoteTopicsService } from './quote-topics.service.js';
import { QuotesService } from './quotes.service.js';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const topic = (slug: string, taxonomyOrder = 0) => ({ slug, nameAr: slug, name: '', taxonomyOrder });
const quote = (id: string, grade: string | null = 'SAHIH') => ({ id, type: 'HADITH', grade, isAthar: false });

function setup(rows: { deeds?: unknown[]; sins?: unknown[]; branches?: unknown[]; open?: string[] }) {
  const prisma = {
    goodDeedQuote: { findMany: vi.fn().mockResolvedValue(rows.deeds ?? []) },
    sinQuote: { findMany: vi.fn().mockResolvedValue(rows.sins ?? []) },
    imanBranchQuote: { findMany: vi.fn().mockResolvedValue(rows.branches ?? []) },
    quote: { findMany: vi.fn().mockResolvedValue((rows.open ?? []).map((id) => ({ id }))) },
  };
  const client = prisma as unknown as PrismaService;
  return { prisma, service: new QuoteTopicsService(client, new QuotesService(client, {} as never)) };
}

describe('QuoteTopicsService', () => {
  it('gives each topic its texts by position, and a text in every topic it belongs to', async () => {
    const { service } = setup({
      deeds: [{ quoteId: B, quote: quote(B), goodDeed: topic('dhikr', 2) }, { quoteId: A, quote: quote(A), goodDeed: topic('dhikr', 2) }],
      sins: [{ quoteId: A, sin: topic('ghiba') }],
      branches: [{ quoteId: A, imanBranch: { number: 12, titleAr: 'شعبة', title: null } }],
      open: [A, B],
    });
    expect((await service.find([A.toUpperCase(), B])).data).toEqual({
      topics: [
        { kind: 'branch', slug: '12', nameAr: 'شعبة', name: null, quotes: [0] },
        { kind: 'good-deed', slug: 'dhikr', nameAr: 'dhikr', name: null, quotes: [0, 1] },
        { kind: 'sin', slug: 'ghiba', nameAr: 'ghiba', name: null, quotes: [0] },
      ],
      unpublished: [],
    });
  });

  it('reads accepted links of listed topics only, and names the texts that no longer open', async () => {
    const { service, prisma } = setup({ open: [A] });
    expect((await service.find([A, B])).data).toEqual({ topics: [], unpublished: [1] });
    const listed = { origin: { in: ['CURATED', 'TAXONOMY'] }, isHidden: false, isListed: true };
    expect(prisma.sinQuote.findMany.mock.calls[0]![0].where).toMatchObject({ quoteId: { in: [A, B] }, reviewStatus: 'ACCEPTED', sin: listed });
    expect(prisma.goodDeedQuote.findMany.mock.calls[0]![0].where).toMatchObject({ reviewStatus: 'ACCEPTED', goodDeed: listed });
    expect(prisma.imanBranchQuote.findMany.mock.calls[0]![0].where).toMatchObject({ reviewStatus: 'ACCEPTED' });
  });

  it('puts a weak hadith of the virtues under its one good deed only', async () => {
    const weak = [...shownWeakFadail().values()][0]!;
    const { service } = setup({
      deeds: [
        { quoteId: weak.id, quote: quote(weak.id, null), goodDeed: topic(weak.deed) },
        { quoteId: weak.id, quote: quote(weak.id, null), goodDeed: topic('another-deed') },
      ],
      open: [weak.id],
    });
    expect((await service.find([weak.id])).data.topics.map((t) => t.slug)).toEqual([weak.deed]);
  });
});

describe('QuoteTopicsDto', () => {
  const errors = async (body: object) => (await validate(plainToInstance(QuoteTopicsDto, body))).length;
  const many = (count: number) => Array.from({ length: count }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);

  it('takes from one to 3000 UUIDs, and the largest valid body fits the byte limit', async () => {
    expect(await errors({ ids: [A] })).toBe(0);
    expect(await errors({ ids: many(QUOTE_TOPICS_MAX_IDS) })).toBe(0);
    expect(Buffer.byteLength(JSON.stringify({ ids: many(QUOTE_TOPICS_MAX_IDS) }))).toBeLessThanOrEqual(QUOTE_TOPICS_MAX_BYTES);
    expect(await errors({ ids: many(QUOTE_TOPICS_MAX_IDS + 1) })).toBe(1);
    expect(await errors({ ids: [] })).toBe(1);
    expect(await errors({})).toBe(1);
    expect(await errors({ ids: [A, 'ghiba'] })).toBe(1);
  });
});
