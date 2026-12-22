/** «المقروء» filtered by door (owner, 2026-12-22): every text of the filter exists in both languages, under the doors' own names. */
import ar from '@/lib/i18n/ar.json';
import en from '@/lib/i18n/en.json';

describe('reads filter', () => {
  it('names the doors as their own pages do', () => {
    expect([ar.goodDeedPicker.title, ar.home.sinEntryLabel, ar.home.akhiraEntryLabel, ar.branches.pageTitle]).toEqual([
      'الطاعات',
      'تخفَّف من ذنب',
      'تذكّر الآخرة',
      'شُعَب الإيمان',
    ]);
  });

  it.each([['ar', ar], ['en', en]])('%s has the texts of the filter', (_name, messages) => {
    expect(messages.reads.filter.all).toBeTruthy();
    expect(messages.reads.page.doorsLabel).toBeTruthy();
    expect(messages.reads.page.topicsLabel).toContain('{{door}}');
    expect(messages.reads.page.doorsError).toBeTruthy();
  });
});
