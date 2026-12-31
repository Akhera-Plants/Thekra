import { describe, expect, it } from 'vitest';
import { alsoInRepeatsSource, collectorReferences, formatGradeCitation, hadithSourceLines } from './grade-citation';

describe('formatGradeCitation', () => {
  it('puts the Sunan book and number before the Arnaut grader (en)', () => {
    expect(
      formatGradeCitation({
        locale: 'en',
        gradeAuthority: 'شعيب الأرنؤوط',
        gradeReference: 'سنن أبي داود، رقم 5186',
        grade: 'SAHIH',
      }),
    ).toBe("Sunan Abi Dawud 5186 · graded sahih by Shu'ayb al-Arna'ut");
  });

  it('puts the Sunan book and number before the Arnaut grader (ar)', () => {
    expect(
      formatGradeCitation({
        locale: 'ar',
        gradeAuthority: 'شعيب الأرنؤوط',
        gradeReference: 'سنن أبي داود، رقم 5186',
        grade: 'SAHIH',
      }),
    ).toBe('سنن أبي داود، رقم 5186 · صحّحه شعيب الأرنؤوط');
  });

  it('keeps Sahihayn short form', () => {
    expect(
      formatGradeCitation({
        locale: 'en',
        gradeAuthority: 'رواه مسلم',
        gradeReference: 'مسلم 35',
      }),
    ).toBe('Narrated by Muslim, no. 35');
  });

  it('never presents the grader as the book', () => {
    const line = formatGradeCitation({
      locale: 'en',
      gradeAuthority: 'شعيب الأرنؤوط',
      gradeReference: 'سنن ابن ماجه، رقم 3942',
      grade: 'SAHIH',
    });
    expect(line?.startsWith("Shu'ayb")).toBe(false);
    expect(line).toMatch(/^Sunan Ibn Majah 3942/);
  });

  it('names a hasan grade by the grader that gave it', () => {
    expect(
      formatGradeCitation({
        locale: 'en',
        gradeAuthority: 'شعيب الأرنؤوط',
        gradeReference: 'سنن أبي داود، رقم 5186',
        grade: 'HASAN',
      }),
    ).toBe("Sunan Abi Dawud 5186 · graded hasan by Shu'ayb al-Arna'ut");
  });

  it('says a weak hadith was weakened, whoever graded it (ar)', () => {
    expect(
      formatGradeCitation({ locale: 'ar', gradeAuthority: 'النووي', gradeReference: 'الأذكار 70', grade: 'DAIF' }),
    ).toBe('الأذكار 70 · ضعّفه النووي');
  });

  it('formats a HadeethEnc citation line (ar)', () => {
    expect(
      formatGradeCitation({
        locale: 'ar',
        gradeAuthority: 'موسوعة الأحاديث النبوية',
        gradeReference: 'صحيح مسلم (1/ 545) (791).',
        grade: 'SAHIH',
      }),
    ).toBe('حكم موسوعة الأحاديث النبوية: صحيح — صحيح مسلم (1/ 545) (791).');
  });

  it('formats a HadeethEnc citation line (en)', () => {
    expect(
      formatGradeCitation({
        locale: 'en',
        gradeAuthority: 'موسوعة الأحاديث النبوية',
        gradeReference: 'Sahih Muslim 791',
        grade: 'HASAN',
      }),
    ).toBe('Hadeeth Encyclopedia ruling: Good — Sahih Muslim 791');
  });

  it('drops an untranslated Arabic edition note from the English line', () => {
    expect(
      formatGradeCitation({
        locale: 'en',
        gradeAuthority: 'موسوعة الأحاديث النبوية',
        gradeReference: 'صحيح البخاري، نشر: دار طوق النجاة، الطبعة: الأولى، 1422ه.',
        grade: 'SAHIH',
      }),
    ).toBe('Hadeeth Encyclopedia ruling: Authentic');
  });
});

describe('formatGradeCitation — Musnad Ahmad and Ibn Hibban (Arna\'ut tahqiq)', () => {
  it('cites the book and number first, then the grader, in both languages', () => {
    const input = {
      gradeAuthority: 'شعيب الأرنؤوط',
      gradeReference: 'مسند أحمد (ط. قرطبة)، رقم 10519، صحيح ابن حبان، رقم 609',
      grade: 'SAHIH',
    };
    expect(formatGradeCitation({ ...input, locale: 'ar' })).toBe(
      'مسند أحمد (ط. قرطبة)، رقم 10519، صحيح ابن حبان، رقم 609 · صحّحه شعيب الأرنؤوط',
    );
    expect(formatGradeCitation({ ...input, locale: 'en' })).toBe(
      "Musnad Ahmad (Qurtuba ed.) 10519, Sahih Ibn Hibban 609 · graded sahih by Shu'ayb al-Arna'ut",
    );
  });
});

describe('formatGradeCitation beside the source badge (round 7, B4)', () => {
  const badge = 'صحيح البخاري، رقم 2595';
  it('drops «رواه البخاري، رقم 2595» when the badge names the same book and number', () => {
    expect(formatGradeCitation({ locale: 'ar', gradeAuthority: 'رواه البخاري', gradeReference: 'البخاري 2595', besideSource: badge })).toBeNull();
    expect(formatGradeCitation({ locale: 'en', gradeAuthority: 'رواه البخاري', gradeReference: 'البخاري 2595', besideSource: badge })).toBeNull();
  });
  it('leaves the plain collector line out when the collector has its own badge (collectorInBadge)', () => {
    expect(
      formatGradeCitation({ locale: 'ar', gradeAuthority: 'رواه مسلم', gradeReference: 'مسلم 253', besideSource: 'رياض الصالحين، رقم 1200', collectorInBadge: true }),
    ).toBeNull();
    // the grader is never lost
    expect(
      formatGradeCitation({ locale: 'ar', gradeAuthority: 'شعيب الأرنؤوط', gradeReference: 'سنن أبي داود، رقم 5186', grade: 'SAHIH', besideSource: 'سنن ابي داود، رقم 5186', collectorInBadge: true }),
    ).toBe('صحّحه شعيب الأرنؤوط');
  });
  it('keeps the line when the badge is another book', () => {
    expect(
      formatGradeCitation({ locale: 'ar', gradeAuthority: 'رواه مسلم', gradeReference: 'مسلم 253', besideSource: 'رياض الصالحين، رقم 1200' }),
    ).toBe('رواه مسلم، رقم 253');
  });
  it('keeps only the grader when the badge already names the Sunan book and number', () => {
    const input = { gradeAuthority: 'شعيب الأرنؤوط', gradeReference: 'سنن أبي داود، رقم 5186', grade: 'SAHIH', besideSource: 'سنن ابي داود، رقم 5186' };
    expect(formatGradeCitation({ locale: 'ar', ...input })).toBe('صحّحه شعيب الأرنؤوط');
    expect(formatGradeCitation({ locale: 'en', ...input })).toBe("Graded sahih by Shu'ayb al-Arna'ut");
  });
  it('keeps «متفق عليه» (it adds the second book)', () => {
    expect(
      formatGradeCitation({ locale: 'ar', gradeAuthority: 'متفق عليه', gradeReference: 'البخاري 1038، مسلم 71', besideSource: 'صحيح البخاري، رقم 1038' }),
    ).toBe('متفق عليه، البخاري 1038، مسلم 71');
  });
});

describe('collectorReferences: the original collector as a second badge (round 7, B4)', () => {
  it('names Muslim beside Riyad as-Salihin or Shu\'ab al-Iman', () => {
    expect(collectorReferences({ locale: 'ar', gradeAuthority: 'رواه مسلم', gradeReference: 'مسلم 253', besideSource: 'رياض الصالحين، رقم 1200' })).toEqual(['صحيح مسلم، رقم 253']);
    expect(collectorReferences({ locale: 'en', gradeAuthority: 'رواه البخاري', gradeReference: 'البخاري 5533', besideSource: 'رياض الصالحين، رقم 1200' })).toEqual(['Sahih al-Bukhari, no. 5533']);
  });
  it('says nothing when the badge already is that book and number', () => {
    expect(collectorReferences({ locale: 'ar', gradeAuthority: 'رواه البخاري', gradeReference: 'البخاري 2595', besideSource: 'صحيح البخاري، رقم 2595' })).toEqual([]);
  });
  it('keeps only the other book of «متفق عليه»', () => {
    expect(collectorReferences({ locale: 'ar', gradeAuthority: 'متفق عليه', gradeReference: 'البخاري 1038، مسلم 71', besideSource: 'صحيح البخاري، رقم 1038' })).toEqual(['صحيح مسلم، رقم 71']);
  });
  it('ignores a grader that is not a collector', () => {
    expect(collectorReferences({ locale: 'ar', gradeAuthority: 'شعيب الأرنؤوط', gradeReference: 'سنن أبي داود، رقم 5186', besideSource: 'رياض الصالحين، رقم 1' })).toEqual([]);
  });
});

describe('alsoInRepeatsSource', () => {
  it('drops «ورد في … رقم 6621» under the badge of the same book and number', () => {
    expect(alsoInRepeatsSource('ورد في الجامع لشعب الإيمان للبيهقي، رقم 6621', 'الجامع لشعب الإيمان (ط الرشد)، رقم 6621', 'الجامع لشعب الإيمان (ط الرشد)')).toBe(true);
    expect(alsoInRepeatsSource('ورد في سنن أبي داود، رقم 12', 'الجامع لشعب الإيمان (ط الرشد)، رقم 6621', 'الجامع لشعب الإيمان (ط الرشد)')).toBe(false);
  });
});

describe('hadithSourceLines (owner round 8: the sources the type chip opens)', () => {
  const hadith = (over: { reference: string; source: string; authority?: string; gradeReference?: string; alsoIn?: string; isAthar?: boolean }) => ({
    source: { name: '', nameAr: over.source },
    hadith: { narrator: null, narratorAr: null, grade: 'SAHIH' as const, reference: over.reference, outsideSahihayn: false },
    isAthar: over.isAthar,
    citation: {
      volume: null,
      page: null,
      gradeAuthority: over.authority ?? null,
      gradeReference: over.gradeReference ?? null,
      alsoIn: over.alsoIn ?? null,
    },
  });

  it('lists the book, then the graded edition with its grader, one line each', () => {
    expect(
      hadithSourceLines(
        hadith({ source: 'صحيح الترغيب والترهيب', reference: 'صحيح الترغيب والترهيب، رقم 386', authority: 'شعيب الأرنؤوط', gradeReference: 'سنن ابن ماجه، رقم 1424' }),
        'ar',
      ),
    ).toEqual(['صحيح الترغيب والترهيب، رقم 386', 'سنن ابن ماجه، رقم 1424 · صحّحه شعيب الأرنؤوط']);
  });

  it('adds both collectors of an agreed-upon hadith after the book it was taken from', () => {
    expect(
      hadithSourceLines(
        hadith({ source: 'رياض الصالحين', reference: 'رياض الصالحين، رقم 1050', authority: 'متفق عليه', gradeReference: 'البخاري 555، مسلم 632' }),
        'ar',
      ),
    ).toEqual(['رياض الصالحين، رقم 1050', 'صحيح البخاري، رقم 555', 'صحيح مسلم، رقم 632']);
  });

  it('says a Sahih source once', () => {
    expect(
      hadithSourceLines(hadith({ source: 'صحيح مسلم', reference: 'صحيح مسلم، رقم 668', authority: 'رواه مسلم', gradeReference: 'مسلم 668' }), 'ar'),
    ).toEqual(['صحيح مسلم، رقم 668']);
  });
});
