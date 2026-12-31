import { describe, expect, it } from 'vitest';
import { buildQuranIndex, findQuotedVerses, mayQuoteVerse, verseSkeleton } from './quoted-verses.js';

/** A few verses in the mushaf's Uthmani spelling, as our Quran rows store them. */
const VERSES = [
  { surahNumber: 1, ayahNumber: 1, textAr: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ' },
  { surahNumber: 2, ayahNumber: 43, textAr: 'وَأَقِيمُوا۟ ٱلصَّلَوٰةَ وَءَاتُوا۟ ٱلزَّكَوٰةَ وَٱرْكَعُوا۟ مَعَ ٱلرَّٰكِعِينَ' },
  {
    surahNumber: 18,
    ayahNumber: 105,
    textAr:
      'أُو۟لَـٰٓئِكَ ٱلَّذِينَ كَفَرُوا۟ بِـَٔايَـٰتِ رَبِّهِمْ وَلِقَآئِهِۦ فَحَبِطَتْ أَعْمَـٰلُهُمْ فَلَا نُقِيمُ لَهُمْ يَوْمَ ٱلْقِيَـٰمَةِ وَزْنًا',
  },
  { surahNumber: 18, ayahNumber: 106, textAr: 'ذَٰلِكَ جَزَآؤُهُمْ جَهَنَّمُ بِمَا كَفَرُوا۟' },
  { surahNumber: 26, ayahNumber: 214, textAr: 'وَأَنذِرْ عَشِيرَتَكَ ٱلْأَقْرَبِينَ' },
  { surahNumber: 108, ayahNumber: 1, textAr: 'إِنَّآ أَعْطَيْنَـٰكَ ٱلْكَوْثَرَ' },
  { surahNumber: 108, ayahNumber: 2, textAr: 'فَصَلِّ لِرَبِّكَ وَٱنْحَرْ' },
  {
    surahNumber: 28,
    ayahNumber: 24,
    textAr: 'فَسَقَىٰ لَهُمَا ثُمَّ تَوَلَّىٰٓ إِلَى ٱلظِّلِّ فَقَالَ رَبِّ إِنِّى لِمَآ أَنزَلْتَ إِلَىَّ مِنْ خَيْرٍ فَقِيرٌ',
  },
  { surahNumber: 48, ayahNumber: 29, textAr: 'مُّحَمَّدٌ رَّسُولُ ٱللَّهِ ۚ وَٱلَّذِينَ مَعَهُۥٓ أَشِدَّآءُ عَلَى ٱلْكُفَّارِ' },
];
const index = buildQuranIndex(VERSES);

describe('verseSkeleton', () => {
  it('folds the Uthmani spelling onto the plain one', () => {
    expect(verseSkeleton('ٱلصَّلَوٰةَ')).toBe(verseSkeleton('الصلاة'));
    expect(verseSkeleton('أَعْمَـٰلُهُمْ')).toBe(verseSkeleton('أعمالهم'));
    expect(verseSkeleton('بِـَٔايَـٰتِ')).toBe(verseSkeleton('بآيات'));
    expect(verseSkeleton('ٱلَّيْلِ')).toBe(verseSkeleton('الليل'));
  });
});

describe('findQuotedVerses', () => {
  it('finds the verse the beta note pointed at, as an exact slice of the stored text', () => {
    const text = 'إنه ليأتي الرجل العظيم السمين يوم القيامة لا يزن عند الله جناح بعوضة اقرؤوا فلا نقيم لهم يوم القيامة وزنا';
    expect(findQuotedVerses(text, index)).toEqual(['فلا نقيم لهم يوم القيامة وزنا']);
  });

  it('leaves a Quranic phrase alone when no word announces a verse', () => {
    expect(findQuotedVerses('قال: فلا نقيم لهم يوم القيامة وزنا', index)).toEqual([]);
    expect(mayQuoteVerse('قال: فلا نقيم لهم يوم القيامة وزنا')).toBe(false);
  });

  it('stops at the mark that closes the quotation', () => {
    const text = 'ثم قرأ: «فلا نقيم لهم يوم القيامة وزنا» ذلك جزاؤهم';
    expect(findQuotedVerses(text, index)).toEqual(['فلا نقيم لهم يوم القيامة وزنا']);
  });

  it('takes in round brackets that enclose the verse exactly', () => {
    expect(findQuotedVerses('في قوله: ^ ( وأقيموا الصلاة وآتوا الزكاة ) ^ قال', index)).toEqual([
      '^ ( وأقيموا الصلاة وآتوا الزكاة ) ^',
    ]);
  });

  it('keeps a three-word run only when it is a whole verse or opens a surah', () => {
    expect(findQuotedVerses('لما نزلت وأنذر عشيرتك الأقربين قام', index)).toEqual(['وأنذر عشيرتك الأقربين']);
    expect(findQuotedVerses('إلى قوله: وأشهد أن محمد رسول الله', index)).toEqual([]);
  });

  it('joins verses recited one after another, and drops the basmala alone', () => {
    expect(findQuotedVerses('فقرأ بسم الله الرحمن الرحيم إنا أعطيناك الكوثر فصل لربك وانحر ثم قال', index)).toEqual([
      'بسم الله الرحمن الرحيم إنا أعطيناك الكوثر فصل لربك وانحر',
    ]);
    expect(findQuotedVerses('فقرئ، فإذا فيه: بسم الله الرحمن الرحيم، من محمد', index)).toEqual([]);
  });

  it('takes in the verse words before an announcing word that is itself in the verse', () => {
    expect(findQuotedVerses('دعاء الأنبياء تعريض: رب إني لما أنزلت إلي من خير فقير', index)).toEqual([
      'رب إني لما أنزلت إلي من خير فقير',
    ]);
  });

  it('skips a text that already marks its verses', () => {
    expect(findQuotedVerses('وقوله: {وأقيموا الصلاة وآتوا الزكاة} [البقرة: 43]', index)).toEqual([]);
  });
});
