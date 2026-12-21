import { describe, expect, it } from 'vitest';
import { splitQuotedVerses } from '../src/quoted-verses.js';

describe('splitQuotedVerses', () => {
  it('draws the verse the API found apart from the rest of the hadith', () => {
    const text = 'لا يزن عند الله جناح بعوضة اقرؤوا فلا نقيم لهم يوم القيامة وزنا';
    expect(splitQuotedVerses(text, ['فلا نقيم لهم يوم القيامة وزنا'])).toEqual([
      { text: 'لا يزن عند الله جناح بعوضة اقرؤوا ', verse: false },
      { text: 'فلا نقيم لهم يوم القيامة وزنا', verse: true },
    ]);
  });

  it('drops the round brackets around a found verse, since ﴿ ﴾ take their place', () => {
    expect(splitQuotedVerses('في قوله: ^ ( إن لدينا أنكالا وجحيما ) ^ قال', ['^ ( إن لدينا أنكالا وجحيما ) ^'])).toEqual([
      { text: 'في قوله: ', verse: false },
      { text: 'إن لدينا أنكالا وجحيما', verse: true },
      { text: ' قال', verse: false },
    ]);
  });

  it('draws the verses an edition marks with braces, keeping their reference', () => {
    expect(splitQuotedVerses('وقولوا: {آمنا بالله وما أنزل إلينا} [البقرة: 136]')).toEqual([
      { text: 'وقولوا: ', verse: false },
      { text: 'آمنا بالله وما أنزل إلينا', verse: true },
      { text: ' [البقرة: 136]', verse: false },
    ]);
  });

  it('keeps the text whole when a verse is not in it (a text cut for display)', () => {
    expect(splitQuotedVerses('قال: خيركم من تعلم القرآن', ['فلا نقيم لهم يوم القيامة وزنا'])).toEqual([
      { text: 'قال: خيركم من تعلم القرآن', verse: false },
    ]);
  });

  it('finds a verse quoted twice at each place, in order', () => {
    const parts = splitQuotedVerses('قرأ أ ب ت ث ثم قرأ أ ب ت ث', ['أ ب ت ث', 'أ ب ت ث']);
    expect(parts.filter((part) => part.verse)).toHaveLength(2);
  });
});
