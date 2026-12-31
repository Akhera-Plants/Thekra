import type { ConfigService } from '@nestjs/config';
import { ExplanationKind, GradeSource, HadithGrade, QuoteType, TextSource } from '@prisma/client';
import { vi } from 'vitest';
import { APPROVED_WORKS } from '../../../prisma/imports/approved-works.js';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { readTaxonomyFile } from '../taxonomy/taxonomy-files.js';
import {
  TAFSIR_SOURCE_IDS,
  hiddenExplanationKeys,
  isHiddenExplanation,
  parseHiddenExplanations,
  sharhKey,
  tafsirKey,
  readableAshur,
} from './hidden-explanations.js';
import { QuoteReaderService } from './quote-reader.service.js';
import { QuotesService } from './quotes.service.js';

const { mukhtasar: MUKHTASAR, sadi: SADI, 'ibn-ashur': ASHUR } = TAFSIR_SOURCE_IDS;
const QUOTE = 'q0000000-0000-4000-8000-000000000001';
const NAJASH = { apiProvider: 'sahihayn', externalId: 'BUKHARI:2142' };
const TAFSIR_LINE = '- { source: mukhtasar, lang: en, ayah: "2:3", verdict: WRONG, reason: "سبب", decision: HIDE }';
const SHARH_LINE = '- { text: "sahihayn BUKHARI:2142", hadeethenc: 66164, verdict: WRONG, reason: "سبب", decision: SHOW }';

const tafsir = (id: string, sourceId: string, languageCode: string, ayahKey: string, text = `text ${id}`) => ({
  id, kind: ExplanationKind.TAFSIR, sourceId, languageCode, ayahKey, text, apiProvider: 'x', externalId: id, reference: null, source: { id: sourceId },
});
const sharh = (hadeethId: string, kind: ExplanationKind, languageCode = 'ar') => ({
  id: `${hadeethId}-${kind}`, kind, sourceId: 'hadeethenc', languageCode, ayahKey: null, text: 'text', reference: null, source: { id: 'hadeethenc' },
  apiProvider: 'hadeethenc.com', externalId: `${hadeethId}:${languageCode}:${kind}:${QUOTE}`,
});

function setup(quote: Record<string, unknown>, rows: unknown[]) {
  const prisma = {
    quote: {
      findUnique: vi.fn().mockResolvedValue({
        id: QUOTE, grade: HadithGrade.SAHIH, gradeSource: GradeSource.SAHIHAYN, isAthar: false, atharSpeakerKey: null,
        atharReviewDecision: null, textSource: TextSource.DIGITAL, textVerifiedAt: null, surahNumber: null, ayahNumber: null, ...quote,
      }),
    },
    quoteFlag: { count: vi.fn().mockResolvedValue(0) },
    explanation: { findMany: vi.fn().mockResolvedValue(rows) },
  } as unknown as PrismaService;
  const config = { get: vi.fn() } as unknown as ConfigService<EnvironmentVariables>;
  const quotes = new QuotesService(prisma, config);
  return { quotes, reader: new QuoteReaderService(prisma, quotes) };
}
const verse = (surahNumber: number, ayahNumber: number) => ({
  type: QuoteType.QURAN_VERSE, surahNumber, ayahNumber, grade: null, apiProvider: 'quran.com', externalId: `${surahNumber}:${ayahNumber}`,
});

describe('hidden-explanations.yaml', () => {
  it('reads both shapes, and keeps the decision', () => {
    expect(parseHiddenExplanations(`tafsir:\n  ${TAFSIR_LINE}\nhadith:\n  ${SHARH_LINE}`)).toEqual([
      { key: tafsirKey(MUKHTASAR, 'en', '2:3'), verdict: 'WRONG', reason: 'سبب', decision: 'HIDE' },
      { key: sharhKey('sahihayn', 'BUKHARI:2142', '66164'), verdict: 'WRONG', reason: 'سبب', decision: 'SHOW' },
    ]);
  });

  it('refuses a line it cannot read, an unknown source, and a repeated entry', () => {
    expect(() => parseHiddenExplanations(TAFSIR_LINE.replace('HIDE', 'MAYBE'))).toThrow('bad line');
    expect(() => parseHiddenExplanations(TAFSIR_LINE.replace('mukhtasar', 'tabari'))).toThrow('bad line');
    expect(() => parseHiddenExplanations(`${SHARH_LINE}\n${SHARH_LINE}`)).toThrow('listed twice');
  });

  it('the file itself is readable and names the sources by their fixed ids', () => {
    expect(parseHiddenExplanations(readTaxonomyFile('hidden-explanations.yaml')).length).toBeGreaterThan(0);
    expect(hiddenExplanationKeys().has(sharhKey(NAJASH.apiProvider, NAJASH.externalId, '66164'))).toBe(true);
    const ids = new Set(APPROVED_WORKS.map((work) => work.id));
    expect(Object.values(TAFSIR_SOURCE_IDS).every((id) => ids.has(id))).toBe(true);
  });

  it('hides one entry of a hadith in every kind and language, and only on that hadith', () => {
    expect(isHiddenExplanation(sharh('66164', 'GHARIB', 'en'), NAJASH)).toBe(true);
    expect(isHiddenExplanation(sharh('66165', 'SHARH'), NAJASH)).toBe(false);
    expect(isHiddenExplanation(sharh('66164', 'SHARH'), { ...NAJASH, externalId: 'BUKHARI:2284' })).toBe(false);
  });
});

describe('served explanations', () => {
  it('a hadith whose only sharh is hidden has no explanation section', async () => {
    const { reader } = setup({ type: QuoteType.HADITH, ...NAJASH }, [sharh('66164', 'SHARH'), sharh('66164', 'FAWAID')]);
    expect((await reader.read(QUOTE, 'ar')).data.explanations).toEqual([]);
  });

  it('a hadith with a right sharh beside the hidden one keeps the right one', async () => {
    const { quotes } = setup({ type: QuoteType.HADITH, ...NAJASH }, [sharh('66164', 'SHARH'), sharh('1', 'SHARH')]);
    expect((await quotes.publicExplanationRows(QUOTE)).rows.map((row) => row.id)).toEqual(['1-SHARH']);
  });

  it('a verse whose English Mukhtasar is hidden falls back to the Arabic one', async () => {
    const { reader } = setup(verse(2, 3), [tafsir('en', MUKHTASAR, 'en', '2:3'), tafsir('ar', MUKHTASAR, 'ar', '2:3')]);
    const { tafsirs } = (await reader.read(QUOTE, 'en')).data;
    expect(tafsirs.map((t) => [t.key, t.languageCode])).toEqual([['mukhtasar', 'ar']]);
  });

  it('a verse whose Sa‘di is hidden loses that tab alone', async () => {
    const { reader } = setup(verse(43, 32), [tafsir('m', MUKHTASAR, 'ar', '43:32'), tafsir('s', SADI, 'ar', '43:32')]);
    expect((await reader.read(QUOTE, 'ar')).data.tafsirs.map((t) => t.key)).toEqual(['mukhtasar']);
  });

  it('the last passage of a surah in Ibn Ashur ends before the next surah', async () => {
    const text = 'آخر الكلام. بسم الله الرحمن الرحيم ## | 2- سورة البقرة كذا سميت';
    const { quotes } = setup(verse(1, 7), [tafsir('a', ASHUR, 'ar', '1:1-7', text)]);
    expect((await quotes.publicExplanationRows(QUOTE)).rows[0]?.text).toBe('آخر الكلام.');
  });
});

describe('readableAshur', () => {
  const row = (text: string, sourceId: string = ASHUR) => ({ sourceId, ayahKey: '16:128', text });

  it('cuts the printer’s line that comes before the heading too', () => {
    const text = 'آخر الكلام. حقوق الطبع محفوظة 1420 ه- 2000 م الطبعة الأولى بسم الله الرحمن الرحيم ## | 17- سورة الإسراء سميت';
    expect(readableAshur(row(text))).toBe('آخر الكلام.');
  });

  it('leaves a heading that is not the next surah, and other sources', () => {
    expect(readableAshur(row('كلام ## | 3- سورة آل عمران كلام'))).toBe('كلام 3- سورة آل عمران كلام');
    expect(readableAshur(row('كلام ## | 17- سورة الإسراء', SADI))).toContain('الإسراء');
  });

  it('drops the page mark with the numbers of the next passage, and keeps a verse number of the author’s own', () => {
    const at = (ayahKey: string, text: string) => readableAshur({ sourceId: ASHUR, ayahKey, text });
    expect(at('2:9', 'كالذي لا حس له. [10] ## |')).toBe('كالذي لا حس له.');
    expect(at('9:90', 'عذاب جهنم. [91- 93] ## |')).toBe('عذاب جهنم.');
    expect(at('4:171', 'وكيلا في هذه السورة. [172، 173] ## |')).toBe('وكيلا في هذه السورة.');
    expect(at('16:20-21', 'في سورة الأعراف [187] ## |')).toBe('في سورة الأعراف [187]');
    expect(at('9:47', 'لظلم عظيم [لقمان: 13] . ## |')).toBe('لظلم عظيم [لقمان: 13] .');
  });
});
