import { describe, expect, it } from 'vitest';
import { mapQuoteToDto, REVIEWED_CONTEXT_BATCH, type QuoteRowForDto } from './quote.mapper.js';
import { shownWeakFadail } from '../../modules/hadith/weak-fadail.js';

function row(overrides: Partial<Record<string, unknown>> = {}): QuoteRowForDto {
  return {
    id: 'q1',
    type: 'HADITH',
    origin: 'LOCAL',
    textAr: 'تبسّمك في وجه أخيك صدقة.',
    matnAr: null,
    isAthar: false,
    atharTextAr: null,
    atharSpeakerKey: null,
    atharSpeakerAr: null,
    atharAttributionKind: null,
    grade: 'SAHIH',
    gradeSource: 'MANUAL',
    gradeAuthority: 'الأستاذ أنس شيخ اكريم',
    gradeReference: 'وعزاه إلى البخاري',
    referenceNumber: null,
    referenceLabel: 'حلقة «بناء العادات»',
    narrator: null,
    narratorAr: null,
    apiProvider: 'lecture:anas-sheikh-akrim',
    externalId: '4EkrbmmIlno:tabassum',
    source: {
      id: 's1',
      name: 'Lectures of Anas Sheikh Akrim',
      nameAr: 'محاضرات الأستاذ أنس شيخ اكريم',
      type: 'SCHOLAR',
      author: 'Anas Sheikh Akrim',
      authorAr: 'أنس شيخ اكريم',
      isExternalApi: false,
      apiProvider: null,
    },
    translations: [],
    tags: [],
    matches: [],
    textSource: 'MANUAL',
    textVerifiedAt: null,
    volume: null,
    page: null,
    bookTitle: null,
    author: null,
    pageOrChapter: null,
    surahNumber: null,
    surahName: null,
    surahNameAr: null,
    ayahNumber: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...overrides,
  } as unknown as QuoteRowForDto;
}

describe('mapQuoteToDto: texts taken from a lecture', () => {
  it('shows no source, episode or grader for a `lecture:*` text', () => {
    const dto = mapQuoteToDto(row(), 'ar');
    expect(dto.source.name).toBe('');
    expect(dto.source.nameAr).toBeNull();
    expect(dto.source.authorAr).toBeNull();
    expect(dto.hadith?.reference).toBeNull();
    expect(dto.citation.gradeAuthority).toBeNull();
    expect(dto.citation.gradeReference).toBeNull();
    expect(JSON.stringify(dto)).not.toContain('أنس');
    expect(dto.hadith?.grade).toBe('SAHIH');
  });

  it('still says when a text was reported by its meaning, without who said so', () => {
    const maana = row({ gradeReference: 'رواه بمعناه، وعزاه إلى البخاري' });
    expect(mapQuoteToDto(maana, 'ar').citation.gradeReference).toBe('رُوي بالمعنى');
    expect(mapQuoteToDto(maana, 'en').citation.gradeReference).toBe('Reported by meaning');
    expect(mapQuoteToDto(row({ gradeReference: 'أورده بلفظه' }), 'ar').citation.gradeReference).toBeNull();
  });

  it('keeps the source of every other text', () => {
    const dto = mapQuoteToDto(row({ apiProvider: null, source: { ...row().source, nameAr: 'صحيح البخاري', name: 'Sahih al-Bukhari' } }), 'ar');
    expect(dto.source.nameAr).toBe('صحيح البخاري');
  });
});

describe('mapQuoteToDto: AUTO_SAHIHAYN text', () => {
  // Riyad al-Salihin 650 shows Bukhari 3475 (audit example 15).
  const reference =
    'أتشفع في حد من حدود الله، ثم قام فاختطب، ثم قال: «إنما أهلك الذين قبلكم، أنهم كانوا إذا سرق فيهم الشريف تركوه»';
  const context =
    'عن عائشة رضي الله عنها، أن قريشا أهمهم شأن المرأة المخزومية التي سرقت، فقالوا: ومن يكلم فيها رسول الله صلى الله عليه وسلم؟ فكلمه أسامة، فقال رسول الله صلى الله عليه وسلم ' +
    reference;
  const auto = (matnAr: string | null, matn = reference) =>
    row({
      apiProvider: 'book:riyad',
      gradeSource: 'AUTO_SAHIHAYN',
      textAr: 'وعن عائشة رضي الله عنها أن قريشا أهمهم شأن المرأة المخزومية',
      matnAr,
      matches: [{ referenceHadith: { matnText: matn } }],
    });

  it('shows the matched narration with its narrator lead when matnAr carries it', () => {
    expect(mapQuoteToDto(auto(context), 'ar').textAr).toBe(context);
  });

  it('shows the Sahihayn matn, not the book\'s own wording, when matnAr is that wording', () => {
    expect(mapQuoteToDto(auto('(صلى الله عليه وسلم) قال: «إنما أهلك الذين قبلكم»'), 'ar').textAr).toBe(reference);
    expect(mapQuoteToDto(auto(null), 'ar').textAr).toBe(reference);
  });

  it('shows the context text when the stored reference matn is still chain', () => {
    const chain = 'ا حدثنا يحيى بن سعيد حدثنا قرة بن خالد حدثني أبو بردة قال قال أبو موسى أقبلت إلى النبي صلى الله عليه وسلم ومعي رجلان';
    const lead = 'أبو بردة قال قال أبو موسى أقبلت إلى النبي صلى الله عليه وسلم ومعي رجلان';
    expect(mapQuoteToDto(auto(lead, chain), 'ar').textAr).toBe(lead);
  });

  it('shows a matnAr written by the reviewed context batch as written', () => {
    // Ends before the reference matn's last words (an editorial tail was cut), so it does not carry the reference.
    const named = 'عن عائشة رضي الله عنها، أن قريشا أهمهم شأن المرأة المخزومية التي سرقت، ثم قام فاختطب';
    expect(mapQuoteToDto(auto(named), 'ar').textAr).toBe(reference);
    const reviewed = row({ ...auto(named), importBatch: REVIEWED_CONTEXT_BATCH } as Record<string, unknown>);
    expect(mapQuoteToDto(reviewed, 'ar').textAr).toBe(named);
  });

  it('falls back to matnAr, then textAr, without a reference', () => {
    const bare = row({ gradeSource: 'AUTO_SAHIHAYN', matnAr: 'متن', matches: [] });
    expect(mapQuoteToDto(bare, 'ar').textAr).toBe('متن');
  });
});

describe('mapQuoteToDto: weak hadith of the virtues', () => {
  const [entry] = shownWeakFadail().values();
  const stored = {
    id: entry!.id,
    apiProvider: 'book:adhkar',
    grade: 'UNGRADED',
    gradeSource: 'AUTHORITY_LEGACY',
    gradeAuthority: null,
    gradeReference: null,
    textAr: 'وروينا في كتاب الترمذي بإسناد ضعيف عن أنس، قال: " لأن أجلس مع قوم " (2) .',
    matnAr: '" لأن أجلس مع قوم " (2) .',
  };

  it('carries the grade, who gave it and where, and the whole wording of its book', () => {
    const dto = mapQuoteToDto(row(stored), 'ar');
    expect(dto.hadith?.grade).toBe('DAIF');
    expect(dto.citation.gradeAuthority).toBe(entry!.grader);
    expect(dto.citation.gradeReference).toBe(entry!.ref);
    expect(dto.textAr).toBe('وروينا في كتاب الترمذي بإسناد ضعيف عن أنس، قال: " لأن أجلس مع قوم ".');
  });

  it('leaves every other ungraded row as stored', () => {
    const dto = mapQuoteToDto(row({ ...stored, id: 'q2' }), 'ar');
    expect(dto.hadith?.grade).toBe('UNGRADED');
    expect(dto.citation.gradeAuthority).toBeNull();
  });
});
