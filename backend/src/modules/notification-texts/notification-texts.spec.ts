import { QuoteType } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { defaultWords, EXCERPT_SUGGESTIONS } from './notification-defaults.js';
import { excerptOf, NotificationTextsService, renderQuote } from './notification-texts.service.js';

const TAHA = {
  id: 'd3f5db60-59e3-4bd9-abc0-6dd385e9abaf',
  type: QuoteType.QURAN_VERSE,
  textAr: 'قَالَ هُمْ أُو۟لَآءِ عَلَىٰٓ أَثَرِى وَعَجِلْتُ إِلَيْكَ رَبِّ لِتَرْضَىٰ',
  surahNameAr: 'طه',
  ayahNumber: 84,
};
const EXCERPT = 'وَعَجِلْتُ إِلَيْكَ رَبِّ لِتَرْضَىٰ';

interface Row {
  id: string;
  kind: string;
  live: unknown;
  draft: unknown;
  approvedAt: Date | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

/** An in-memory stand-in for the two tables and the public quotes. */
function fakePrisma(quotes = [TAHA]) {
  const rows: Row[] = [];
  const switches = new Map<string, boolean>();
  let n = 0;
  const isNull = (v: unknown) => v === null || (typeof v === 'object' && v !== null && String(v) === 'DbNull');
  const clean = (v: unknown) => (isNull(v) ? null : v);
  const prisma = {
    notificationText: {
      count: async ({ where }: { where: { kind: string } }) => rows.filter((r) => r.kind === where.kind).length,
      create: async ({ data }: { data: Partial<Row> }) => {
        const row: Row = { id: `00000000-0000-4000-8000-00000000000${n++}`, kind: '', live: null, draft: null, approvedAt: null, sortOrder: 0, createdAt: new Date(), updatedAt: new Date(), ...data };
        rows.push(row);
        return row;
      },
      findUnique: async ({ where }: { where: { id: string } }) => rows.find((r) => r.id === where.id) ?? null,
      findMany: async ({ where }: { where?: object } = {}) => (where ? rows.filter((r) => r.live !== null) : rows),
      update: async ({ where, data }: { where: { id: string }; data: Partial<Row> }) => {
        const row = rows.find((r) => r.id === where.id)!;
        for (const [k, v] of Object.entries(data)) (row as unknown as Record<string, unknown>)[k] = clean(v);
        return row;
      },
      delete: async ({ where }: { where: { id: string } }) => rows.splice(rows.findIndex((r) => r.id === where.id), 1)[0],
      deleteMany: async ({ where }: { where: { id: string } }) => {
        const i = rows.findIndex((r) => r.id === where.id);
        if (i >= 0) rows.splice(i, 1);
        return { count: i >= 0 ? 1 : 0 };
      },
    },
    notificationKindSwitch: {
      findMany: async ({ where }: { where?: { enabled: boolean } } = {}) =>
        [...switches].filter(([, enabled]) => !where || enabled === where.enabled).map(([kind, enabled]) => ({ kind, enabled })),
      upsert: async ({ where, create }: { where: { kind: string }; create: { enabled: boolean } }) => switches.set(where.kind, create.enabled),
    },
    quote: { findMany: async () => quotes },
  };
  return { prisma: prisma as unknown as PrismaService, rows };
}

const FARD = { titleAr: '{prayer}: أول وقتها', bodyAr: '{quote}', titleEn: '{prayer}: start of its time', bodyEn: 'Hasten to it at its start.' };

describe('NotificationTextsService («مراجعة التنبيهات», owner 2026-12-21)', () => {
  it('serves nothing until the owner approves, and an edit waits while the approved words go out', async () => {
    const { prisma } = fakePrisma();
    const service = new NotificationTextsService(prisma);
    const draft = await service.create('fardEarly', { ...FARD, quote: { id: TAHA.id, excerpt: EXCERPT } });
    expect(draft.draftQuote).toBe(`﴿${EXCERPT}﴾ [طه: 84]`);
    expect((await service.publicCopy(0)).texts).toEqual({});

    await service.approve(draft.id);
    const served = (await service.publicCopy(1)).texts.fardEarly!;
    expect(served).toEqual([{ id: draft.id, ar: { title: '{prayer}: أول وقتها', body: `﴿${EXCERPT}﴾ [طه: 84]` }, en: { title: FARD.titleEn, body: FARD.bodyEn } }]);

    await service.updateDraft(draft.id, { ...FARD, bodyAr: 'بادِر إليها' , quote: undefined });
    expect((await service.publicCopy(2)).texts.fardEarly![0]!.ar.body).toBe(`﴿${EXCERPT}﴾ [طه: 84]`);
    await service.approve(draft.id);
    expect((await service.publicCopy(3)).texts.fardEarly![0]!.ar.body).toBe('بادِر إليها');
  });

  it('refuses an excerpt that is not letter for letter in the text, a field the kind does not allow and a missing language', async () => {
    const service = new NotificationTextsService(fakePrisma().prisma);
    await expect(service.create('fardEarly', { ...FARD, quote: { id: TAHA.id, excerpt: 'وعجلت إليك رب لترضى' } })).rejects.toMatchObject({
      response: { problems: { quote: ['excerptNotInText'] } },
    });
    await expect(service.create('habit', { titleAr: 'عنوان', titleEn: 'Title', bodyAr: 'اليوم: {amount}', bodyEn: '{amount}' })).rejects.toMatchObject({
      response: { problems: { titleAr: ['fieldNotEditable'], titleEn: ['fieldNotEditable'] } },
    });
    await expect(service.create('friday', { titleAr: 'المحاسبة', bodyAr: 'دقيقتان', titleEn: 'Review' })).rejects.toMatchObject({
      response: { problems: { bodyEn: ['empty'] } },
    });
    await expect(service.create('evening', { titleAr: 'ورد', bodyAr: '{quote}', titleEn: 'x', bodyEn: 'y' })).rejects.toMatchObject({
      response: { problems: { bodyAr: ['quoteNotAllowed'] } },
    });
  });

  it('leaves out an approved text whose verse is no longer public', async () => {
    const { prisma } = fakePrisma();
    const service = new NotificationTextsService(prisma);
    await service.create('fardEarly', { ...FARD, quote: { id: TAHA.id, excerpt: EXCERPT } }, true);
    expect((await service.publicCopy(0)).texts.fardEarly).toHaveLength(1);
    (prisma as unknown as { quote: { findMany: () => Promise<unknown[]> } }).quote.findMany = async () => [];
    expect((await service.publicCopy(COPY_AFTER_TTL)).texts.fardEarly).toBeUndefined();
  });

  it('stops a kind for everyone, and dropping a never-approved draft drops the text', async () => {
    const { prisma, rows } = fakePrisma();
    const service = new NotificationTextsService(prisma);
    await service.setKindEnabled('evening', false);
    expect((await service.publicCopy(0)).disabled).toEqual(['evening']);
    await expect(service.setKindEnabled('nope', false)).rejects.toMatchObject({ status: 404 });
    const text = await service.create('friday', { titleAr: 'المحاسبة', bodyAr: 'دقيقتان', titleEn: 'Review', bodyEn: 'Two minutes' });
    await service.discardDraft(text.id);
    expect(rows).toHaveLength(0);
  });

  it('cuts the suggested excerpts from the stored text and shows the built-in words as templates', async () => {
    expect(excerptOf(TAHA.textAr, 5, 8)).toBe(EXCERPT);
    expect(excerptOf(TAHA.textAr, 5, 9)).toBeNull();
    expect(renderQuote({ ...TAHA, type: QuoteType.HADITH, surahNameAr: null, ayahNumber: null }, 'نص')).toBe('«نص»');
    const { suggestions } = await new NotificationTextsService(fakePrisma().prisma).adminOverview();
    expect(suggestions[0]).toEqual({ kind: 'fardEarly', quote: { id: TAHA.id, excerpt: EXCERPT }, rendered: `﴿${EXCERPT}﴾ [طه: 84]` });
    expect(EXCERPT_SUGGESTIONS.every((s) => s.kind === 'fardEarly')).toBe(true);
    expect(defaultWords('fardEarly').ar).toEqual({ title: '{prayer}: أول وقتها', body: 'دخل وقت {prayer}، فبادِر إليها في أول وقتها.' });
    expect(defaultWords('habit').ar.body).toBe('المطلوب اليوم: {amount}');
  });
});

const COPY_AFTER_TTL = 120_000;
