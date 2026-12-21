import { lastValueFrom, of } from 'rxjs';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { QuotedVersesInterceptor, collectHadiths } from './quoted-verses.interceptor.js';
import { QuotedVersesService } from './quoted-verses.service.js';

const VERSE = {
  surahNumber: 18,
  ayahNumber: 105,
  textAr:
    'أُو۟لَـٰٓئِكَ ٱلَّذِينَ كَفَرُوا۟ بِـَٔايَـٰتِ رَبِّهِمْ وَلِقَآئِهِۦ فَحَبِطَتْ أَعْمَـٰلُهُمْ فَلَا نُقِيمُ لَهُمْ يَوْمَ ٱلْقِيَـٰمَةِ وَزْنًا',
};
const HADITH = 'لا يزن عند الله جناح بعوضة اقرؤوا فلا نقيم لهم يوم القيامة وزنا';

function makeService(findMany = vi.fn().mockResolvedValue([VERSE])) {
  const prisma = { quote: { findMany } } as unknown as PrismaService;
  return { service: new QuotedVersesService(prisma), findMany };
}

function run(interceptor: QuotedVersesInterceptor, body: unknown): Promise<unknown> {
  const next: CallHandler = { handle: () => of(body) };
  return lastValueFrom(interceptor.intercept({} as ExecutionContext, next));
}

describe('collectHadiths', () => {
  it('finds hadith objects anywhere in a body, and nothing else', () => {
    const hadith = { type: 'HADITH', textAr: HADITH };
    const body = { data: [{ type: 'QURAN_VERSE', textAr: 'x' }, { group: { quotes: [hadith] } }], meta: { total: 2 } };
    expect(collectHadiths(body)).toEqual([hadith]);
  });
});

describe('QuotedVersesInterceptor', () => {
  it('adds the quoted verse to a hadith without changing its text', async () => {
    const { service } = makeService();
    const body = { data: { id: '1', type: 'HADITH', textAr: HADITH } };
    await run(new QuotedVersesInterceptor(service), body);
    expect(body.data).toMatchObject({ textAr: HADITH, quotedVerses: ['فلا نقيم لهم يوم القيامة وزنا'] });
  });

  it('does not load the mushaf when no hadith can quote a verse', async () => {
    const { service, findMany } = makeService();
    await run(new QuotedVersesInterceptor(service), { data: [{ type: 'HADITH', textAr: 'إنما الأعمال بالنيات' }] });
    expect(findMany).not.toHaveBeenCalled();
  });

  it('loads the mushaf once for many responses', async () => {
    const { service, findMany } = makeService();
    const interceptor = new QuotedVersesInterceptor(service);
    await run(interceptor, { data: { type: 'HADITH', textAr: HADITH } });
    await run(interceptor, { data: { type: 'HADITH', textAr: HADITH } });
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('sends the body as it is when the mushaf cannot be loaded', async () => {
    const { service } = makeService(vi.fn().mockRejectedValue(new Error('db down')));
    const body = { data: { type: 'HADITH', textAr: HADITH } };
    await expect(run(new QuotedVersesInterceptor(service), body)).resolves.toBe(body);
    expect(body.data).not.toHaveProperty('quotedVerses');
  });
});
