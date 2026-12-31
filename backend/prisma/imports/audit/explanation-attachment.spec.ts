import { describe, expect, it } from 'vitest';
import { TAFSIR_SOURCE_IDS, hiddenExplanationKeys, tafsirKey } from '../../../src/modules/quotes/hidden-explanations.js';
import {
  arabicStems,
  bestSharhMatch,
  englishStems,
  hasNoWords,
  parseAyahKey,
  printedVerse,
  quotesAnotherVerseFirst,
  sharhDoubt,
  stemWeights,
  tafsirDoubt,
} from './explanation-attachment.js';
import { doubtSharh, isUnread, loadReviewed, reviewedLine, textHash } from './explanations-audit.js';

const NAJASH = 'نهى النبي صلى الله عليه وسلم عن النجش';
const ASB = 'عن ابن عمر رضي الله عنهما قال: نهى النبي صلى الله عليه وسلم عن عسب الفحل';
const QIYAM = 'من قام رمضان إيمانا واحتسابا غفر له ما تقدم من ذنبه';
const SIYAM = 'عن أبي هريرة رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم: من صام رمضان إيمانا واحتسابا غفر له ما تقدم من ذنبه';
/** Common narration words are common in the weights; each telling word is in one text only. */
const CORPUS = [
  ...Array.from({ length: 300 }, () => 'عن ابن عمر رضي الله عنهما قال: نهى النبي صلى الله عليه وسلم عن'),
  ...Array.from({ length: 3000 }, () => 'قال رسول الله صلى الله عليه وسلم'),
  NAJASH, ASB, QIYAM, SIYAM,
];
const weight = stemWeights(CORPUS.map(arabicStems));
const doubt = (text: string, entry: string) => sharhDoubt(bestSharhMatch([text], arabicStems(entry), weight));

describe('a sharh and its hadith', () => {
  it('doubts al-Bukhari 2142: only the formula «نهى النبي ﷺ عن» is shared', () => {
    expect(doubt(NAJASH, ASB)).toBe('THIN');
  });

  it('doubts one telling word replaced by another: قام and صام', () => {
    expect(doubt(QIYAM, SIYAM)).toBe('SWAP');
  });

  it('accepts the same hadith with its narrator before it', () => {
    expect(doubt(SIYAM, `عن أبي هريرة ${SIYAM.slice(SIYAM.indexOf('من صام'))}`)).toBeNull();
  });

  it('takes the better of the whole text and the matn', () => {
    const best = bestSharhMatch([NAJASH, QIYAM], arabicStems(QIYAM), weight);
    expect(best.share).toBe(1);
  });
});

describe('a tafsir and its verse', () => {
  const VERSES = ['the opening praise belongs lord worlds', 'fasting prescribed believers before', 'travel provisions righteousness pilgrimage', 'orphans property guardians maturity'];
  const stems = new Map(VERSES.map((text, index) => [`2:${index + 1}`, englishStems(text)]));
  const filler = Array.from({ length: 200 }, (_, index) => new Set([`w${index}`]));
  const verses = { stems, weight: stemWeights([...stems.values(), ...filler]) };
  const check = (key: string, text: string) => tafsirDoubt(parseAyahKey(key)!, text, englishStems(text), verses);

  it('passes a text on its own verse, and one that covers a range', () => {
    expect(check('2:2', 'Fasting is prescribed for believers as for those before')).toBeNull();
    expect(check('2:2-3', 'Take provisions when you travel; righteousness in pilgrimage')).toBeNull();
  });

  it('doubts a text that explains the next verse, and one that explains no verse near it', () => {
    expect(check('2:2', 'Take provisions when you travel; righteousness in pilgrimage')).toBe('NEIGHBOUR');
    expect(check('2:2', 'Nothing here is about it')).toBe('NO_COVER');
  });

  it('trusts the verse number printed at the start', () => {
    expect(check('2:3', '4. Take provisions when you travel; righteousness in pilgrimage')).toBe('PRINTED');
    expect(check('2:3', '3. In other words altogether')).toBeNull();
    expect(printedVerse({ surah: 4, start: 67, end: 67 }, '66 - 68 - ولو أنا')).toBe('OWN');
    expect(printedVerse({ surah: 4, start: 67, end: 67 }, 'no number')).toBeNull();
  });

  it('doubts a row with no words', () => {
    expect(check('2:2', '×')).toBe('EMPTY');
    expect(hasNoWords('كلمة')).toBe(false);
  });

  it('reads the first quoted verse number of an Ibn Ashur passage', () => {
    const range = { surah: 2, start: 5, end: 6 };
    expect(quotesAnotherVerseFirst(range, 'كلام (5) كلام (6)')).toBe(false);
    expect(quotesAnotherVerseFirst(range, 'كلام (7)')).toBe(true);
    expect(quotesAnotherVerseFirst(range, 'كلام')).toBe(true);
  });
});

describe('what has been read', () => {
  const quote = { apiProvider: 'sahihayn', externalId: 'BUKHARI:0', textAr: NAJASH, matnAr: null };

  it('asks to read a new doubtful pair, and stops asking once that wording is in the reviewed file', () => {
    const found = doubtSharh({ quote, entry: { id: '66164', hadeeth: ASB } }, weight)!;
    expect(isUnread(found, new Set())).toBe(true);
    expect(isUnread(found, new Set([reviewedLine(found)]))).toBe(false);
    expect(isUnread({ ...found, hash: textHash('another wording') }, new Set([reviewedLine(found)]))).toBe(true);
  });

  it('does not ask again about a hidden row', () => {
    const key = tafsirKey(TAFSIR_SOURCE_IDS.mukhtasar, 'en', '2:3');
    expect(isUnread({ key, hash: 'any', signal: 'PRINTED' }, new Set())).toBe(false);
  });

  it('no row is both hidden and reviewed as right', () => {
    const hidden = hiddenExplanationKeys();
    expect([...loadReviewed()].filter((line) => hidden.has(line.split('\t')[0]!))).toEqual([]);
  });
});
