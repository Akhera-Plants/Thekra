import { describe, expect, it } from 'vitest';
import ar from '../../../../../messages/ar.json';
import en from '../../../../../messages/en.json';
import { HABITS_TABS, habitsTabOf, habitsTabRoute } from './habits-tabs';

describe('«عاداتي» tabs', () => {
  it('are «الكل · عاداتي · فرائضي · توباتي · الأعمال الدورية · السجل», «الكل» first on /practice', () => {
    expect(HABITS_TABS.map((t) => t.key)).toEqual(['all', 'habits', 'prayers', 'tawba', 'periodic', 'record']);
    expect(HABITS_TABS[0]).toMatchObject({ key: 'all', href: '/practice' });
    expect(new Set(HABITS_TABS.map((t) => t.icon)).size).toBe(HABITS_TABS.length);
    expect(HABITS_TABS.map((t) => ar.practice.tabs[t.key])).toEqual(['الكل', 'عاداتي', 'فرائضي', 'توباتي', 'الأعمال الدورية', 'السجل']);
    for (const tab of HABITS_TABS) expect(en.practice.tabs[tab.key]).toBeTruthy();
  });

  it('marks the tab of a path; a habit page sits under «عاداتي» and «محاسبة النفس» under «السجل»', () => {
    expect(habitsTabOf('/practice')).toBe('all');
    expect(habitsTabOf('/practice/habits')).toBe('habits');
    expect(habitsTabOf('/practice/habits/abc')).toBe('habits');
    expect(habitsTabOf('/practice/prayers')).toBe('prayers');
    expect(habitsTabOf('/practice/tawba')).toBe('tawba');
    expect(habitsTabOf('/practice/periodic')).toBe('periodic');
    expect(habitsTabOf('/practice/review')).toBe('record');
    expect(habitsTabOf('/practice/record')).toBe('record');
    expect(habitsTabOf('/practice/strategies')).toBeNull();
  });

  it('opens old and new `?tab=` keys on their route', () => {
    expect(habitsTabRoute('today')).toBe('/practice');
    expect(habitsTabRoute('wird')).toBe('/practice');
    expect(habitsTabRoute('my-habits')).toBe('/practice/habits');
    expect(habitsTabRoute('prayers')).toBe('/practice/prayers');
    expect(habitsTabRoute('tawba')).toBe('/practice/tawba');
    expect(habitsTabRoute('people')).toBe('/practice/periodic');
    expect(habitsTabRoute('review')).toBe('/practice/review');
    expect(habitsTabRoute('record')).toBe('/practice/record');
    expect(habitsTabRoute('toString')).toBeNull();
    expect(habitsTabRoute('nope')).toBeNull();
    expect(habitsTabRoute(null)).toBeNull();
  });
});
