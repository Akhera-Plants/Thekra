import { describe, expect, it } from 'vitest';
import { createCustomPeriodic, PERIODIC_ACTS } from '@thekra/practice-core';
import ar from '../../../messages/ar.json';
import en from '../../../messages/en.json';
import {
  HIDDEN_PERIODIC_ACTS,
  isSuggestionKey,
  offeredCatalogActs,
  offeredSuggestions,
  PERIODIC_SUGGESTIONS,
  SICK_VISIT_SUGGESTION,
  suggestionChoice,
  SUGGESTION_KEYS,
} from './periodic-suggestions';

const TODAY = '2026-12-11';
const titleAr = (key: (typeof SUGGESTION_KEYS)[number]) => ar.practice.periodic.suggestions[key].title;

describe('«أضف عملًا دوريًا»', () => {
  it('no longer offers «ختمة القرآن»، «صيام يوم عرفة» and «صيام عاشوراء», nor the people lists', () => {
    const keys = offeredCatalogActs(PERIODIC_ACTS).map((a) => a.key);
    for (const hidden of HIDDEN_PERIODIC_ACTS) expect(keys).not.toContain(hidden);
    expect(keys).not.toContain('silat');
    expect(keys).toEqual(['sadaqah', 'ithnayn-khamis', 'ayyam-bid', 'ziyarat-qubur']);
  });

  it('offers the same sixteen suggestions as the app, each titled in both languages', () => {
    expect(PERIODIC_SUGGESTIONS.map((s) => s.key)).toEqual([...SUGGESTION_KEYS]);
    for (const key of SUGGESTION_KEYS) {
      expect(ar.practice.periodic.suggestions[key].title).toBeTruthy();
      expect(en.practice.periodic.suggestions[key].rhythm).toBeTruthy();
    }
    expect(PERIODIC_SUGGESTIONS.filter((s) => s.group === 'worship').map((s) => s.key)).toEqual(['jumuaSunan', 'tasbih']);
    expect(PERIODIC_SUGGESTIONS.filter((s) => s.note).map((s) => s.key)).toEqual(['tasbih']);
    expect(ar.practice.periodic.suggestions.tasbih.note).toBeTruthy();
  });

  it('links only to topic pages, none for the acts without one', () => {
    for (const s of PERIODIC_SUGGESTIONS) if (s.topic) expect(s.topic).toMatch(/^[a-z-]+$/);
    expect(PERIODIC_SUGGESTIONS.filter((s) => !s.topic).map((s) => s.key)).toEqual(['hadiya', 'saqy', 'ghars', 'tasbih']);
  });

  it('starts each suggestion on its own rhythm; one that comes with an event with no reminder', () => {
    expect(suggestionChoice('weekly')).toBe('week');
    expect(suggestionChoice('monthly')).toBe('month');
    expect(suggestionChoice('onEvent')).toBe('none');
    expect(PERIODIC_SUGGESTIONS.find((s) => s.key === SICK_VISIT_SUGGESTION)?.rhythm).toBe('onEvent');
  });

  it('hides a suggestion once an own act carries its title', () => {
    const plan = createCustomPeriodic({ id: 'p', title: titleAr('iyada'), rule: { kind: 'everyNDays', n: 30, anchor: TODAY }, slots: ['20:00'], createdOn: TODAY });
    const offered = offeredSuggestions([plan], titleAr).map((s) => s.key);
    expect(offered).not.toContain('iyada');
    expect(offered).toHaveLength(SUGGESTION_KEYS.length - 1);
  });

  it('accepts only known keys from the address bar', () => {
    expect(isSuggestionKey('iyada')).toBe(true);
    expect(isSuggestionKey('khatma')).toBe(false);
    expect(isSuggestionKey(null)).toBe(false);
  });
});
