/**
 * E2E: global search (GET /v1/search, src/modules/search).
 *
 * Checks the two hand-kept twins first (the SQL search key against the TypeScript one, the SQL reader gate against
 * the Prisma one), then the endpoint on the seeded texts: spelling variants, whole two-letter words, the reader gate,
 * keyset pages, chips and their counts, and the 400s.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { searchKey } from '../src/common/text/search-key.js';
import { GradePolicy } from '../src/modules/hadith/grade-policy.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { seedTestFixtures } from './fixtures/seed-test-fixtures.js';
import { truncateAll } from './helpers/reset-db.js';
import { closeTestApp, createTestApp } from './helpers/test-app.js';

const Q = (n: string) => `00000000-0000-4000-8000-0000000000${n}`;

interface ISearchBody {
  data: {
    texts: Array<{ id: string; snippet: { text: string; highlights: Array<[number, number]> } }>;
    goodDeeds: Array<{ id: string; titleAr: string; route: { section: string; slug: string } }>;
    sins: Array<{ id: string; titleAr: string; route: { section: string; slug: string } }>;
    topics: Array<{ id: string }>;
  };
  meta: {
    query: string;
    counts: { texts: number; goodDeeds: number; sins: number; topics: number } | null;
    textsSearched: boolean;
    nextCursor: string | null;
  };
}

describe('Global search (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const search = async (query: Record<string, string | number>, status = 200) =>
    (await request(app.getHttpServer()).get('/v1/search').query(query).expect(status)).body as ISearchBody;
  const textIds = async (q: string) => (await search({ q, type: 'texts' })).data.texts.map((hit) => hit.id);

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await truncateAll(prisma);
    await seedTestFixtures();
  });

  afterAll(async () => {
    await closeTestApp(app);
  });

  describe('twins', () => {
    it('the SQL key equals the TypeScript key on every topic name and on spelling edge cases', async () => {
      const [sins, deeds, branches] = await Promise.all([
        prisma.sin.findMany({ select: { nameAr: true, name: true } }),
        prisma.goodDeed.findMany({ select: { nameAr: true, name: true } }),
        prisma.imanBranch.findMany({ select: { titleAr: true, title: true } }),
      ]);
      const samples = [
        ...sins.flatMap((row) => [row.nameAr, row.name]),
        ...deeds.flatMap((row) => [row.nameAr, row.name]),
        ...branches.flatMap((row) => [row.titleAr, row.title ?? '']),
        'الصَّلَاةُ', 'إِيمَانٌ وأَمانة', 'مسؤول مسئول', 'رقم ١٢٣ Patience', 'الـصـبر‏', '«نص»، (قصير)', 'ی ک ۴',
      ];
      expect(samples.length).toBeGreaterThan(20);
      for (const sample of samples) {
        const [row] = await prisma.$queryRaw<Array<{ key: string }>>`SELECT thekra_search_key(${sample}) AS key`;
        expect(row.key, sample).toBe(searchKey(sample));
      }
    });

    it('the Quran key reads the Uthmani spelling as the common one', async () => {
      // The fixture verse of prisma/release/verify.sql, copied from the stored Quran text.
      const [row] = await prisma.$queryRaw<Array<{ key: string }>>`
        SELECT thekra_search_quran_key('وَأَقِيمُوا۟ ٱلصَّلَوٰةَ وَءَاتُوا۟ ٱلزَّكَوٰةَ') AS key`;
      expect(row.key).toBe(' واقيموا الصلاه واتوا الزكاه ');
    });

    it('readerSql selects the same quotes as the Prisma reader gate', async () => {
      const allowed = GradePolicy.defaultAllowedGrades();
      const viaSql = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT q.id FROM "Quote" q WHERE ${GradePolicy.readerSql('q', allowed)} ORDER BY q.id`;
      const viaPrisma = await prisma.quote.findMany({
        where: { AND: [GradePolicy.whereClause(allowed), GradePolicy.readerClause()] },
        select: { id: true },
        orderBy: { id: 'asc' },
      });
      expect(viaSql.map((row) => row.id)).toEqual(viaPrisma.map((row) => row.id));
      expect(viaSql.length).toBeGreaterThan(10);
    });
  });

  describe('texts', () => {
    it('finds a word whatever its tashkeel, best match first', async () => {
      const plain = await textIds('الغضب');
      expect(await textIds('الغَضَبُ')).toEqual(plain);
      expect(new Set(plain)).toEqual(new Set([Q('13'), Q('18')]));
    });

    it('folds hamza seats, ta marbuta and alef maqsura', async () => {
      expect(await textIds('يؤمن')).toEqual([Q('10')]);
      expect(await textIds('يئمن')).toEqual([Q('10')]);
      expect(new Set(await textIds('الجمعة'))).toEqual(new Set([Q('06'), Q('12')]));
      expect(await textIds('الجمعه')).toEqual(await textIds('الجمعة'));
      expect(await textIds('عسى')).toEqual([Q('02')]);
    });

    it('matches a two-letter word only as a word', async () => {
      expect(await textIds('بر')).toEqual([Q('14')]);
    });

    it('needs every word of the query', async () => {
      expect(await textIds('الغضب القلب')).toEqual([Q('18')]);
    });

    it('marks the matched letters in the snippet', async () => {
      const [hit] = (await search({ q: 'الصدق', type: 'texts' })).data.texts;
      const marked = hit.snippet.highlights.map(([from, to]) => hit.snippet.text.slice(from, to));
      expect(marked.length).toBeGreaterThan(0);
      expect(marked.every((part) => searchKey(part).includes('صدق'))).toBe(true);
    });

    it('never returns a text the reader gate hides', async () => {
      const ids = await textIds('لأغراض الاختبار');
      expect(ids).not.toContain(Q('f1'));
      expect(ids).not.toContain(Q('f6'));
      const shown = await prisma.quote.findMany({
        where: {
          AND: [
            { textAr: { contains: 'الِاخْتِبَارِ' } },
            GradePolicy.whereClause(GradePolicy.defaultAllowedGrades()),
            GradePolicy.readerClause(),
          ],
        },
        select: { id: true },
      });
      expect(new Set(ids)).toEqual(new Set(shown.map((row) => row.id)));
    });

    it('pages with a cursor, without gaps or repeats, up to the first page count', async () => {
      const first = await search({ q: 'الله', type: 'texts', limit: 2 });
      const total = first.meta.counts?.texts ?? 0;
      expect(total).toBeGreaterThan(4);
      const seen = first.data.texts.map((hit) => hit.id);
      let cursor = first.meta.nextCursor;
      while (cursor) {
        const page = await search({ q: 'الله', type: 'texts', limit: 2, cursor });
        expect(page.meta.counts).toBeNull();
        seen.push(...page.data.texts.map((hit) => hit.id));
        cursor = page.meta.nextCursor;
      }
      expect(seen).toHaveLength(total);
      expect(new Set(seen).size).toBe(total);
    });
  });

  describe('chips and topics', () => {
    it('counts every chip on the first page, whatever chip is open', async () => {
      const all = await search({ q: 'الغيبة' });
      const sinsOnly = await search({ q: 'الغيبة', type: 'sins' });
      expect(sinsOnly.meta.counts).toEqual(all.meta.counts);
      expect(sinsOnly.data.texts).toEqual([]);
      expect(all.meta.counts?.texts).toBeGreaterThan(0);
    });

    it('opens a topic on its own page', async () => {
      const { data } = await search({ q: 'الحسد', type: 'sins' });
      expect(data.sins[0]).toMatchObject({ titleAr: 'الحسد', route: { section: 'sins', slug: 'hasad' } });
      const deeds = await search({ q: 'Charity', type: 'good-deeds' });
      expect(deeds.data.goodDeeds.map((hit) => hit.route.slug)).toContain('sadaqah');
    });

    it('searches topics only for a one-letter query', async () => {
      const { data, meta } = await search({ q: 'ص' });
      expect(meta.textsSearched).toBe(false);
      expect(meta.counts?.texts).toBe(0);
      expect(data.texts).toEqual([]);
      expect(meta.counts?.goodDeeds).toBeGreaterThan(0);
    });

    it('returns empty lists and zero counts when nothing matches', async () => {
      const { data, meta } = await search({ q: 'قخصثق' });
      expect(meta.counts).toEqual({ texts: 0, goodDeeds: 0, sins: 0, topics: 0 });
      expect(meta.nextCursor).toBeNull();
      expect([...data.texts, ...data.sins, ...data.goodDeeds, ...data.topics]).toEqual([]);
    });
  });

  describe('validation', () => {
    it('rejects a missing, empty or too long query', async () => {
      await search({}, 400);
      await search({ q: '' }, 400);
      await search({ q: 'ب'.repeat(101) }, 400);
    });

    it('rejects an unknown chip and a forged cursor', async () => {
      await search({ q: 'الله', type: 'books' }, 400);
      await search({ q: 'الله', cursor: 'bm90LWEtY3Vyc29y' }, 400);
      const { meta } = await search({ q: 'الله', type: 'texts', limit: 1 });
      await search({ q: 'الله', type: 'sins', cursor: meta.nextCursor ?? '' }, 400);
    });

    it('is cached publicly', async () => {
      const res = await request(app.getHttpServer()).get('/v1/search').query({ q: 'الصدق' }).expect(200);
      expect(res.headers['cache-control']).toContain('public');
    });
  });
});
