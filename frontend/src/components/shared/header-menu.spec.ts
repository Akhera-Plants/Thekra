import { describe, expect, it } from 'vitest';
import { NAV_FEATURES, WEB_ACCOUNT_MENU, WEB_HEADER } from '@thekra/practice-core';
import ar from '../../../messages/ar.json';
import en from '../../../messages/en.json';
import { AKHIRA_ITEM, CIRCLES_SHOWN, currentHeaderItem, HEADER_ACCOUNT, HEADER_LINKS, HEADER_MENU_ITEMS, HEADER_MORE, isMoreCurrent, READS_ITEM } from './header-menu';

describe('header (round 6, C-07 b / C-05 a)', () => {
  it('has the links, «المزيد» and the account menu in the shared order', () => {
    expect(HEADER_LINKS.filter((i) => i !== AKHIRA_ITEM).map((i) => i.key)).toEqual([...WEB_HEADER.links]);
    // Round 8, F2: الرئيسية، عاداتي، تذكّر الآخرة، الطاعات، التوبات، شعب الإيمان.
    expect(HEADER_LINKS.map((i) => i.key)).toEqual(['home', 'habits', 'akhira', 'good-deeds', 'sins', 'branches']);
    // «صحبة» is hidden on the web for now (owner 2026-12-11).
    expect(CIRCLES_SHOWN).toBe(false);
    // «المقروء» sits right after «المحفوظات» (owner 2026-12-11).
    expect(HEADER_MORE.map((i) => i.key)).toEqual(['strategies', 'saved', 'reads']);
    expect(HEADER_ACCOUNT.map((i) => i.key)).toEqual([...WEB_ACCOUNT_MENU]);
  });

  it('never repeats an item between the header and «المزيد», and keeps settings out of both', () => {
    const links = new Set(HEADER_LINKS.map((i) => i.key as string));
    for (const entry of HEADER_MORE) expect(links.has(entry.key)).toBe(false);
    expect(HEADER_MENU_ITEMS.map((i) => i.key as string)).not.toContain('settings');
    expect(HEADER_MENU_ITEMS.map((i) => i.key as string)).not.toContain('browse');
  });

  it('names and places every item exactly as the shared nav map (ar + en)', () => {
    for (const entry of [...HEADER_MENU_ITEMS, ...HEADER_ACCOUNT]) {
      if (entry === READS_ITEM || entry === AKHIRA_ITEM) continue;
      const feature = NAV_FEATURES.find((f) => f.key === entry.key);
      expect(feature, entry.key).toBeDefined();
      expect(entry.href?.replace(/#.*$/, '') ?? null).toBe(feature?.web);
      if (entry.key === 'sins') continue;
      expect((ar.nav.menuItems as Record<string, string>)[entry.key], `ar ${entry.key}`).toBe(feature?.ar);
      expect((en.nav.menuItems as Record<string, string>)[entry.key], `en ${entry.key}`).toBe(feature?.en);
    }
  });

  it('names `sins` «التوبات» in the header only; its page keeps the shared name (round 8, F2)', () => {
    expect(ar.nav.menuItems.sins).toBe('التوبات');
    expect(en.nav.menuItems.sins).toBe('Repentance');
    expect(NAV_FEATURES.find((f) => f.key === 'sins')?.ar).toBe(ar.nav.sins);
  });

  it('names «المقروء» as its page does (a web page the shared map does not list)', () => {
    expect(NAV_FEATURES.some((f) => f.key === READS_ITEM.key)).toBe(false);
    expect(ar.nav.menuItems.reads).toBe(ar.reads.page.title);
    expect(en.nav.menuItems.reads).toBe(en.reads.page.title);
  });

  it('names the feature «صحبة» everywhere: «رفقة» is gone from the copy (owner round 7, D1)', () => {
    expect(JSON.stringify(ar)).not.toMatch(/رفق(ة|ت|ات)/);
    expect(ar.nav.menuItems.circles).toBe('صحبة');
  });

  it('names «تذكّر الآخرة» and opens its topic page (owner round 7)', () => {
    expect(NAV_FEATURES.some((f) => f.key === AKHIRA_ITEM.key)).toBe(false);
    expect(ar.nav.menuItems.akhira).toBe('تذكّر الآخرة');
    expect(AKHIRA_ITEM.href).toBe('/good-deeds/dhikr-akhira');
  });

  it('shows no item without a web page while «صحبة» (app only) is hidden', () => {
    expect(HEADER_MENU_ITEMS.filter((i) => i.href === null).map((i) => i.key)).toEqual([]);
  });

  it('marks the deepest matching item', () => {
    expect(currentHeaderItem('/')).toBe('home');
    expect(currentHeaderItem('/practice')).toBe('habits');
    expect(currentHeaderItem('/practice/review')).toBe('habits');
    expect(currentHeaderItem('/practice/habits/p1')).toBe('habits');
    expect(currentHeaderItem('/practice/leave-sin/moment')).toBe('habits');
    expect(currentHeaderItem('/practice/strategies')).toBe('strategies');
    expect(currentHeaderItem('/favorites/reminders')).toBe('saved');
    expect(currentHeaderItem('/good-deeds/dhikr')).toBe('good-deeds');
    expect(currentHeaderItem('/good-deeds/dhikr-akhira')).toBe('akhira');
    expect(currentHeaderItem('/sins/ghibah')).toBe('sins');
    expect(currentHeaderItem('/settings/notifications')).toBeNull();
    expect(currentHeaderItem('/reads')).toBe('reads');
    expect(isMoreCurrent('saved')).toBe(true);
    expect(isMoreCurrent('reads')).toBe(true);
    expect(isMoreCurrent('habits')).toBe(false);
  });
});
