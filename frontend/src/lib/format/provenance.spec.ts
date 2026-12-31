import { describe, expect, it } from 'vitest';
import { englishOnlyProvenance, kabiraReferenceLine } from './provenance';

describe('englishOnlyProvenance', () => {
  it('keeps the English part and drops an untranslated Arabic tail', () => {
    expect(englishOnlyProvenance('الكبائر للذهبي، الكبيرة رقم 4 — الكبيرة الرابعة')).toBe(
      'Al-Kabair by al-Dhahabi, major sin no. 4',
    );
  });

  it('returns null when nothing English is left', () => {
    expect(englishOnlyProvenance('باب لم يترجم')).toBeNull();
    expect(englishOnlyProvenance(null)).toBeNull();
  });

  it('leaves a fully English reference as it is', () => {
    expect(englishOnlyProvenance('صحيح البخاري، رقم 1992')).toBe('Sahih al-Bukhari, no. 1992');
  });
});

describe('kabiraReferenceLine (round 9 د23)', () => {
  it('says the kabira once when the heading names it', () => {
    expect(kabiraReferenceLine('الكبائر للذهبي، الكبيرة رقم 4 — الكبيرة الرابعة في ترك الصلاة')).toBe('الكبائر للذهبي، الكبيرة الرابعة في ترك الصلاة');
  });
  it('keeps the number when there is no heading, and nothing for no reference', () => {
    expect(kabiraReferenceLine('الكبائر للذهبي، الكبيرة رقم 4')).toBe('الكبائر للذهبي، الكبيرة رقم 4');
    expect(kabiraReferenceLine(null)).toBeNull();
  });
});
