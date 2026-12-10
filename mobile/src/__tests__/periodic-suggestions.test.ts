/**
 * The trial layouts' periodic acts (owner 2026-12-10, periodic-suggestions.ts): the presets they stop offering, the
 * group «أعمال تترك أثرًا في القلب» and «فرائض دورية» (their prefill and rules, made through practice-core
 * `createCustomPeriodic`), the device list of the فرائض plans, and the «المرضى» list leaving «صلة الرحم والأحباب».
 */

import {
  activePeriodicActs,
  createCustomPeriodic,
  createPlan,
  createRelative,
  emptyStore,
  PERIODIC_ACTS,
  upsertPlan,
  type Plan,
  type Rule,
} from '@thekra/practice-core';
import ar from '../lib/i18n/ar.json';
import en from '../lib/i18n/en.json';
import { customRule } from '../lib/practice/hub-view';
import { shownCircles } from '../lib/practice/kinship-form';
import {
  FARD_SUGGESTIONS,
  fardKeyOf,
  fixedRuleOf,
  HEART_SUGGESTIONS,
  liveFardPlans,
  offeredHeartSuggestions,
  offeredPeriodicActs,
  parseFardPeriodicPlans,
  sameFardPlans,
  SICK_VISIT_SUGGESTION,
  suggestionPrefill,
  suggestionTextKey,
  withoutFardActs,
} from '../lib/practice/periodic-suggestions';
import { DEFAULT_PREFS, parsePrefs } from '../lib/practice/prefs';

const NOW = '2026-12-10T09:00:00.000Z';
const TODAY = '2026-12-10'; // a Thursday
const THURSDAY = 4;

/** Topic slugs checked against the public `GET /v1/good-deeds` (77 topics) on 2026-12-10. */
const VERIFIED_TOPICS = new Set(['iyadat-marid', 'islah-bayn-nas', 'hubb-fillah', 'qada-hawaij', 'kafalat-yatim', 'sadaqah', 'imatat-adha', 'haqq-jar', 'jumua', 'salam']);

function lookup(dict: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, key) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[key] : undefined), dict);
}

function custom(id: string, title: string, rule: Rule = { kind: 'weekdays', days: [5] }): Plan {
  return createCustomPeriodic({ id, title, rule, slots: ['20:00'], createdOn: TODAY }, NOW);
}

describe('the add sheet of «الأعمال الدورية»', () => {
  const keys = (acts: readonly { key: string }[]) => acts.map((a) => a.key);

  it('offers every catalog act not in use in the current app, as before', () => {
    expect(keys(offeredPeriodicActs(PERIODIC_ACTS, new Set(), false))).toEqual(PERIODIC_ACTS.map((a) => a.key));
    expect(keys(offeredPeriodicActs(PERIODIC_ACTS, new Set(['silat', 'sadaqah', 'khatma']), false))).toEqual(
      PERIODIC_ACTS.filter((a) => a.key !== 'sadaqah' && a.key !== 'khatma').map((a) => a.key),
    );
  });

  it('stops offering «ختمة القرآن», «صيام يوم عرفة» and «صيام عاشوراء» in a trial layout', () => {
    expect(keys(offeredPeriodicActs(PERIODIC_ACTS, new Set(), true))).toEqual(['silat', 'sadaqah', 'ithnayn-khamis', 'ayyam-bid', 'ziyarat-qubur']);
  });

  it('keeps «صلة الرحم والأحباب» offered while in use', () => {
    expect(keys(offeredPeriodicActs(PERIODIC_ACTS, new Set(['silat']), true))).toContain('silat');
  });

  it('still lists a hidden act a member already added', () => {
    const store = upsertPlan(
      emptyStore(),
      createPlan({ id: 'k', habitKey: 'khatma', deedSlug: 'quran', title: 'ختمة', unit: 'times', amount: 1, activeDaysPerWeek: 1, slots: ['20:00'], createdOn: TODAY }, NOW),
      NOW,
    );
    expect(keys(withoutFardActs(activePeriodicActs(store), {}))).toEqual(['khatma']);
  });
});

describe('«أعمال تترك أثرًا في القلب»', () => {
  it('lists the owner’s acts (with the catalog’s, the report’s eighteen), each with a title and a rhythm in both languages', () => {
    expect(HEART_SUGGESTIONS.map((s) => s.key)).toEqual([
      'iyada',
      'janaza',
      'islah',
      'ziyara',
      'hawaij',
      'yatim',
      'itam',
      'sirr',
      'hadiya',
      'saqy',
      'ghars',
      'salam',
      'adha',
      'jar',
      'jumuaSunan',
      'tasbih',
    ]);
    expect(typeof lookup(ar, 'homeLayout.periodic.suggestions.tasbih.note')).toBe('string');
    expect(typeof lookup(en, 'homeLayout.periodic.suggestions.tasbih.note')).toBe('string');
    for (const s of [...HEART_SUGGESTIONS, ...FARD_SUGGESTIONS]) {
      for (const field of ['title', 'rhythm'] as const) {
        expect(typeof lookup(ar, suggestionTextKey(s.key, field))).toBe('string');
        expect(typeof lookup(en, suggestionTextKey(s.key, field))).toBe('string');
      }
    }
  });

  it('links only verified topic pages', () => {
    for (const s of [...HEART_SUGGESTIONS, ...FARD_SUGGESTIONS]) if (s.topic) expect(VERIFIED_TOPICS.has(s.topic)).toBe(true);
    expect(FARD_SUGGESTIONS.map((s) => s.key)).toEqual(['jumua']);
    expect(HEART_SUGGESTIONS.find((s) => s.key === 'tasbih')).toMatchObject({ group: 'worship', note: true });
    expect(HEART_SUGGESTIONS.find((s) => s.key === 'tasbih')?.topic).toBeUndefined();
  });

  it('opens weekly acts on Friday and monthly ones on the 1st', () => {
    const weekly = suggestionPrefill('hawaij', THURSDAY);
    expect(weekly).toMatchObject({ titleKey: 'homeLayout.periodic.suggestions.hawaij.title', fixedRule: null, fard: null, onEvent: false });
    expect(customRule(weekly!.values, TODAY)).toEqual({ kind: 'weekdays', days: [5] });
    const monthly = suggestionPrefill('yatim', THURSDAY);
    expect(customRule(monthly!.values, TODAY)).toEqual({ kind: 'monthlyDay', day: 1 });
    expect(monthly!.onEvent).toBe(false);
  });

  it('opens an act that comes with an event as a gentle monthly check', () => {
    for (const key of ['iyada', 'janaza', 'islah', 'adha']) {
      const prefill = suggestionPrefill(key, THURSDAY);
      expect(prefill?.onEvent).toBe(true);
      expect(customRule(prefill!.values, TODAY)).toEqual({ kind: 'monthlyDay', day: 1 });
    }
  });

  it('builds a valid act of the member’s own for every suggestion', () => {
    for (const s of [...HEART_SUGGESTIONS, ...FARD_SUGGESTIONS]) {
      const prefill = suggestionPrefill(s.key, THURSDAY)!;
      const rule = prefill.fixedRule ?? customRule(prefill.values, TODAY);
      expect(rule).not.toBeNull();
      expect(() => custom(s.key, s.key, rule!)).not.toThrow();
    }
  });

  it('knows no other suggestion', () => {
    expect(suggestionPrefill(undefined, THURSDAY)).toBeNull();
    expect(suggestionPrefill('khatma', THURSDAY)).toBeNull();
    expect(suggestionPrefill(['iyada'], THURSDAY)).toBeNull();
  });

  it('hides a suggestion once an act of the member’s own carries its title', () => {
    const titleOf = (key: string) => String(lookup(ar, suggestionTextKey(key as 'iyada', 'title')));
    const plans = [custom('p1', ' إطعام الطعام '), createPlan({ id: 'h', deedSlug: 'x', title: 'عيادة المريض', unit: 'times', amount: 1, activeDaysPerWeek: 7, slots: ['09:00'], createdOn: TODAY }, NOW)];
    const offered = offeredHeartSuggestions(plans, titleOf).map((s) => s.key);
    expect(offered).not.toContain('itam');
    expect(offered).toContain('iyada');
    expect(offered).toHaveLength(HEART_SUGGESTIONS.length - 1);
  });

  it('sends the old «المرضى» add link to «عيادة المريض»', () => {
    expect(SICK_VISIT_SUGGESTION).toBe('iyada');
  });
});

describe('«فرائض دورية»', () => {
  it('keeps each فريضة on its own rule', () => {
    expect(suggestionPrefill('jumua', THURSDAY)).toMatchObject({ fixedRule: { kind: 'weekdays', days: [5] }, fard: 'jumua', onEvent: false });
    expect(suggestionPrefill('fitr', THURSDAY)).toBeNull();
  });

  it('keeps a rule the form cannot draw, and lets the form decide the rest', () => {
    expect(fixedRuleOf('jumua', { kind: 'weekdays', days: [1] })).toEqual({ kind: 'weekdays', days: [5] });
    expect(fixedRuleOf(null, { kind: 'hijriYearly', month: 9, day: 28 })).toEqual({ kind: 'hijriYearly', month: 9, day: 28 });
    expect(fixedRuleOf(null, { kind: 'hijriMonthDays', days: [13] })).toEqual({ kind: 'hijriMonthDays', days: [13] });
    expect(fixedRuleOf(null, { kind: 'weekdays', days: [5] })).toBeNull();
    expect(fixedRuleOf(null, { kind: 'monthlyDay', day: 1 })).toBeNull();
    expect(fixedRuleOf(null, undefined)).toBeNull();
  });

  it('parses the device list defensively', () => {
    expect(parseFardPeriodicPlans(undefined)).toEqual({});
    expect(parseFardPeriodicPlans(['p1'])).toEqual({});
    expect(parseFardPeriodicPlans('p1')).toEqual({});
    expect(parseFardPeriodicPlans({ jumua: 'p1', fitr: 7, zakat: 'p3', ramadan: 'p4' })).toEqual({ jumua: 'p1' });
    expect(parseFardPeriodicPlans({ jumua: '', fitr: 'x'.repeat(101) })).toEqual({});
  });

  it('is part of the practice prefs, empty by default', () => {
    expect(DEFAULT_PREFS.fardPeriodicPlans).toEqual({});
    expect(parsePrefs(null).fardPeriodicPlans).toEqual({});
    expect(parsePrefs({ v: 1 }).fardPeriodicPlans).toEqual({});
    expect(parsePrefs({ v: 1, fardPeriodicPlans: { jumua: 'p1', fitr: null } }).fardPeriodicPlans).toEqual({ jumua: 'p1' });
    expect(parsePrefs(JSON.stringify({ v: 1, fardPeriodicPlans: { jumua: 'p2', fitr: 'p3' } })).fardPeriodicPlans).toEqual({ jumua: 'p2' });
  });

  it('drops ids whose plan is gone', () => {
    const map = { jumua: 'gone' };
    const live = liveFardPlans(map, [{ id: 'p1' }, { id: 'p9' }]);
    expect(live).toEqual({});
    expect(sameFardPlans(live, map)).toBe(false);
    expect(liveFardPlans({ jumua: 'p1' }, [{ id: 'p1' }])).toEqual({ jumua: 'p1' });
    expect(sameFardPlans({ jumua: 'p1' }, { jumua: 'p1' })).toBe(true);
    expect(sameFardPlans({}, {})).toBe(true);
  });

  it('finds the فريضة a plan was added as', () => {
    expect(fardKeyOf({ jumua: 'p1' }, 'p1')).toBe('jumua');
    expect(fardKeyOf({ jumua: 'p1' }, 'p3')).toBeNull();
  });

  it('shows the فرائض plans in «فرائضي», not in the trial «الأعمال الدورية»', () => {
    let store = emptyStore();
    for (const p of [custom('j', 'صلاة الجمعة'), custom('own', 'زيارة جدتي'), custom('f', 'زكاة الفطر', { kind: 'hijriYearly', month: 9, day: 28 })]) store = upsertPlan(store, p, NOW);
    const acts = activePeriodicActs(store);
    expect(withoutFardActs(acts, { jumua: 'j' }).map((a) => a.key)).toEqual(['custom:own', 'custom:f']);
    expect(withoutFardActs(acts, {}).map((a) => a.key)).toEqual(['custom:j', 'custom:own', 'custom:f']);
  });
});

describe('«المرضى» in «صلة الرحم والأحباب»', () => {
  const kin = createRelative({ id: 'r1', name: 'خالتي', relation: '', rule: { kind: 'everyNDays', n: 7, anchor: TODAY } });
  const sick = createRelative({ id: 'r2', name: 'جاري', relation: '', rule: { kind: 'everyNDays', n: 2, anchor: TODAY }, circle: 'sick' });

  it('keeps every list in the current app', () => {
    expect(shownCircles([], false)).toEqual(['kin', 'parents', 'neighbors', 'friends', 'sick']);
  });

  it('leaves «المرضى» out of a trial layout unless it still holds people', () => {
    expect(shownCircles([kin], true)).toEqual(['kin', 'parents', 'neighbors', 'friends']);
    expect(shownCircles([kin, sick], true)).toEqual(['kin', 'parents', 'neighbors', 'friends', 'sick']);
  });
});
