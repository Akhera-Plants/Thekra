import { describe, expect, it } from 'vitest';
import { parseWordMeanings } from './word-meanings';

describe('parseWordMeanings', () => {
  it('splits one term per line at its first colon, keeping «أي:» inside the meaning', () => {
    const text =
      'جبريل: هو أمين الوحي من الملائكة، وجبريل اسم عبراني للملَك، ومعناه بالعربية: عبد الله، وقيل: إنه أفضل الملائكة.\nأهل السماء: أي: الملائكة.\nالقبول: أي: الحب في قلوب أهل الدين والخير.\nالبغضاء: المقت والكراهية.';
    expect(parseWordMeanings(text)).toEqual([
      {
        term: 'جبريل',
        meaning: 'هو أمين الوحي من الملائكة، وجبريل اسم عبراني للملَك، ومعناه بالعربية: عبد الله، وقيل: إنه أفضل الملائكة.',
      },
      { term: 'أهل السماء', meaning: 'أي: الملائكة.' },
      { term: 'القبول', meaning: 'أي: الحب في قلوب أهل الدين والخير.' },
      { term: 'البغضاء', meaning: 'المقت والكراهية.' },
    ]);
  });

  it('splits the same list written as one paragraph', () => {
    const text =
      'جبريل: هو أمين الوحي من الملائكة، وقيل: إنه أفضل الملائكة. أهل السماء: أي: الملائكة. القبول: أي: الحب في قلوب أهل الدين والخير. البغضاء: المقت والكراهية.';
    expect(parseWordMeanings(text)?.map((pair) => pair.term)).toEqual(['جبريل', 'أهل السماء', 'القبول', 'البغضاء']);
  });

  it('keeps a single term', () => {
    expect(parseWordMeanings('وهلي: فكري.')).toEqual([{ term: 'وهلي', meaning: 'فكري.' }]);
  });

  it('accepts a short phrase as a term, commas included, when each term has its own line', () => {
    const pairs = parseWordMeanings('فاستمع له، وأنصِتْ: الاستماع أخص من الإنصات.\nقُرآنه: قراءته.');
    expect(pairs?.map((pair) => pair.term)).toEqual(['فاستمع له، وأنصِتْ', 'قُرآنه']);
  });

  it('adds a line that is not a term to the meaning before it', () => {
    expect(parseWordMeanings('الكبرياء: العظمة.\nأي: العلو والرفعة.')).toEqual([
      { term: 'الكبرياء', meaning: 'العظمة. أي: العلو والرفعة.' },
    ]);
  });

  it('does not take an explaining sentence in a paragraph for a new term', () => {
    const pairs = parseWordMeanings('العز: القهر والغلبة. وقيل: القوة. الكبرياء: العظمة.');
    expect(pairs).toEqual([
      { term: 'العز', meaning: 'القهر والغلبة. وقيل: القوة.' },
      { term: 'الكبرياء', meaning: 'العظمة.' },
    ]);
  });

  it('returns null when the text cannot be split reliably', () => {
    expect(parseWordMeanings('')).toBeNull();
    expect(parseWordMeanings('نص بلا نقطتين يشرح الكلمات شرحًا متصلًا.')).toBeNull();
    // Opens with a sentence, not a term.
    expect(parseWordMeanings('هذا شرح طويل يبدأ بجملة كاملة فيها كلمات كثيرة جدًا قبل النقطتين: ثم يكمل.')).toBeNull();
    // A paragraph with one colon and more sentences after it is prose.
    expect(parseWordMeanings('قال العلماء: الصبر ثلاثة أنواع. وهو من أعظم الأعمال.')).toBeNull();
  });
});
