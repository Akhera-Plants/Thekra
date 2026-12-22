import { HadithGrade, QuoteType } from '@prisma/client';
import { readTaxonomyFile } from '../taxonomy/taxonomy-files.js';
import { GradePolicy } from './grade-policy.js';
import { parseWeakFadail, shownWeakFadail } from './weak-fadail.js';

const line = (over: Partial<Record<'id' | 'grader' | 'verdict' | 'decision', string>> = {}) =>
  `  - { id: ${over.id ?? '11111111-1111-4111-8111-111111111111'}, ref: "الأذكار، رقم 238", deed: dhikr, grader: "${over.grader ?? 'النووي'}", verdict: "${over.verdict ?? 'بإسناد ضعيف'}", decision: ${over.decision ?? 'SHOW'} }`;

describe('parseWeakFadail', () => {
  it('reads the verdict with its grader and place', () => {
    expect(parseWeakFadail(`texts:\n  # فضل قراءة\n${line()}`)).toEqual([
      {
        id: '11111111-1111-4111-8111-111111111111',
        ref: 'الأذكار، رقم 238',
        deed: 'dhikr',
        grader: 'النووي',
        verdict: 'بإسناد ضعيف',
        decision: 'SHOW',
      },
    ]);
    expect(parseWeakFadail(line({ decision: '' }))[0]?.decision).toBeNull();
  });

  it("refuses al-Albani's verdict", () => {
    expect(() => parseWeakFadail(line({ grader: 'الألباني' }))).toThrow(/never published/);
    expect(parseWeakFadail(line({ grader: 'الألباني', decision: 'HIDE' }))).toHaveLength(1);
  });

  it('refuses more than plain weakness', () => {
    for (const verdict of ['إسناده ضعيف جدا', 'حديث منكر', 'موضوع', 'فيه متروك', 'لا أصل له']) {
      expect(() => parseWeakFadail(line({ verdict }))).toThrow(/more than weak/);
    }
  });

  it('refuses an unknown decision, a bad line and a repeated id', () => {
    expect(() => parseWeakFadail(line({ decision: 'KEEP' }))).toThrow(/SHOW, HIDE or empty/);
    expect(() => parseWeakFadail('  - { id: 1 }')).toThrow(/bad line/);
    expect(() => parseWeakFadail(`${line()}\n${line()}`)).toThrow(/listed twice/);
  });
});

describe('GradePolicy: weak hadith of the virtues', () => {
  const [entry] = shownWeakFadail().values();
  const row = { id: entry!.id, type: QuoteType.HADITH, grade: HadithGrade.UNGRADED, isAthar: false };
  const hadith = { ...row, gradeSource: 'AUTHORITY_LEGACY' as const, atharSpeakerKey: null, atharReviewDecision: null };

  it('the committed list shows only reviewed rows', () => {
    const rows = parseWeakFadail(readTaxonomyFile('weak-fadail.yaml'));
    expect(shownWeakFadail().size).toBe(rows.filter((r) => r.decision === 'SHOW').length);
    expect(shownWeakFadail().size).toBeGreaterThan(0);
  });

  it('opens the page of a listed row and of no other weak row', () => {
    expect(GradePolicy.isPublishable(hadith)).toBe(true);
    expect(GradePolicy.isPublishable({ ...hadith, id: '00000000-0000-4000-8000-000000000000' })).toBe(false);
  });

  it('a row graded sahih or hasan since is not called weak', () => {
    expect(GradePolicy.weakFadail({ ...row, grade: HadithGrade.HASAN })).toBeNull();
    expect(GradePolicy.weakFadail({ ...row, grade: null })).toBe(entry);
    expect(GradePolicy.weakFadail({ ...row, isAthar: true })).toBeNull();
  });

  it("lists a deed's own rows only", () => {
    const ids = (slug?: string) => JSON.stringify(GradePolicy.weakFadailClause(slug));
    expect(ids(entry!.deed)).toContain(entry!.id);
    expect(ids('salah')).not.toContain(entry!.id);
  });

  it('stays out of the clause every other public read uses', () => {
    expect(JSON.stringify(GradePolicy.readerClause())).not.toContain(entry!.id);
    expect(JSON.stringify(GradePolicy.savedClause())).toContain(entry!.id);
  });
});
