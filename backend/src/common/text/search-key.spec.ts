import { describe, expect, it } from 'vitest';
import {
  buildSnippet,
  hamzaSpellings,
  highlightRanges,
  nameMatchTier,
  parseSearchQuery,
  searchKey,
  SNIPPET_LENGTH,
} from './search-key.js';

const marked = (text: string, ranges: Array<[number, number]>) => ranges.map(([from, to]) => text.slice(from, to));

describe('searchKey', () => {
  it('drops tashkeel and folds hamza seats, alef maqsura and ta marbuta', () => {
    expect(searchKey('الصَّلَاةُ')).toBe(' الصلاه ');
    expect(searchKey('إِيمَانٌ وأَمانة')).toBe(' ايمان وامانه ');
    expect(searchKey('مسؤول مسئول')).toBe(' مسءول مسءول ');
    expect(searchKey('على')).toBe(' علي ');
  });

  it('turns punctuation into single spaces and keeps one space at each end', () => {
    expect(searchKey('«إنما الأعمال بالنيات»،  (متفق عليه)')).toBe(' انما الاعمال بالنيات متفق عليه ');
    expect(searchKey('   ')).toBe('  ');
  });

  it('reads Arabic-Indic digits and lower-cases Latin letters', () => {
    expect(searchKey('رقم ١٢٣ Patience')).toBe(' رقم 123 patience ');
  });

  it('drops tatweel and invisible direction marks', () => {
    expect(searchKey('الـصـبر‏')).toBe(' الصبر ');
  });
});

describe('parseSearchQuery', () => {
  it('drops the article from a long enough word', () => {
    expect(parseSearchQuery('الصلاة')).toEqual({ phrase: 'الصلاه', terms: [{ core: 'صلاه', whole: false }] });
    expect(parseSearchQuery('والصبر').terms).toEqual([{ core: 'صبر', whole: false }]);
  });

  it('keeps the article when too little would remain', () => {
    expect(parseSearchQuery('الله').terms).toEqual([{ core: 'الله', whole: false }]);
  });

  it('matches a two-letter word whole and ignores a one-letter one', () => {
    expect(parseSearchQuery('حج').terms).toEqual([{ core: 'حج', whole: true }]);
    expect(parseSearchQuery('ص')).toEqual({ phrase: 'ص', terms: [] });
  });

  it('removes repeated words and keeps at most six', () => {
    expect(parseSearchQuery('صبر صبر').terms).toHaveLength(1);
    expect(parseSearchQuery('اول ثان ثالث رابع خامس سادس سابع').terms).toHaveLength(6);
  });

  it('returns nothing for punctuation alone', () => {
    expect(parseSearchQuery('؟!')).toEqual({ phrase: '', terms: [] });
  });
});

describe('nameMatchTier', () => {
  const tier = (name: string, query: string) => nameMatchTier(searchKey(name), parseSearchQuery(query));

  it('ranks an exact name, then a prefix, then a word start, then a substring', () => {
    expect(tier('الصلاة', 'الصلاه')).toBe(0);
    expect(tier('الصلاة على النبي', 'الصلاة')).toBe(1);
    expect(tier('المحافظة على الصلاة', 'الصلاة')).toBe(2);
    expect(tier('المحافظة على الصلاة', 'صلاة')).toBe(3);
  });

  it('matches all the words apart, and nothing else', () => {
    expect(tier('بر الوالدين وصلة الرحم', 'الرحم الوالدين')).toBe(4);
    expect(tier('الصبر', 'الصلاة')).toBeNull();
    expect(tier('الصبر', '')).toBeNull();
  });
});

describe('hamzaSpellings', () => {
  it('lists the words typed with a hamza seat, tashkeel out', () => {
    expect(hamzaSpellings('الإِيمَان بالله')).toEqual(['الإيمان']);
    expect(hamzaSpellings('آمنوا')).toEqual(['آمنوا']);
  });

  it('leaves out two-letter words and words without a seat', () => {
    expect(hamzaSpellings('أن الصبر')).toEqual([]);
  });
});

describe('highlightRanges', () => {
  const terms = (query: string) => parseSearchQuery(query).terms;

  it('finds a term through tashkeel and hamza seats', () => {
    const text = 'وَأَقِيمُوا الصَّلَاةَ';
    expect(marked(text, highlightRanges(text, terms('الصلاة')))).toEqual(['صَّلَاة']);
  });

  it('finds the Uthmani spelling of a verse', () => {
    const text = 'وَأَقِيمُوا۟ ٱلصَّلَوٰةَ';
    expect(marked(text, highlightRanges(text, terms('الصلاة')))).toEqual(['صَّلَوٰة']);
    const believers = 'ٱلَّذِينَ ءَامَنُوا۟';
    expect(marked(believers, highlightRanges(believers, terms('آمنوا')))).toEqual(['ءَامَنُوا']);
  });

  it('merges overlapping ranges and returns none without terms', () => {
    const text = 'صبرا صبرا';
    expect(highlightRanges(text, terms('صبر صبرا'))).toEqual([[0, 4], [5, 9]]);
    expect(highlightRanges(text, [])).toEqual([]);
  });
});

describe('buildSnippet', () => {
  const terms = parseSearchQuery('هدف').terms;

  it('keeps a short text whole', () => {
    const snippet = buildSnippet('نص قصير فيه هدف', terms);
    expect(snippet).toMatchObject({ text: 'نص قصير فيه هدف', clippedStart: false, clippedEnd: false });
    expect(marked(snippet.text, snippet.highlights)).toEqual(['هدف']);
  });

  it('opens a long text near its first match, on word boundaries', () => {
    const text = `${'كلمة '.repeat(80)}هدف ${'كلمة '.repeat(80)}`.trim();
    const snippet = buildSnippet(text, terms);
    expect(snippet.clippedStart).toBe(true);
    expect(snippet.clippedEnd).toBe(true);
    expect(snippet.text.length).toBeLessThanOrEqual(SNIPPET_LENGTH + 5);
    expect(snippet.text.startsWith('كلمة')).toBe(true);
    expect(marked(snippet.text, snippet.highlights)).toEqual(['هدف']);
  });
});
