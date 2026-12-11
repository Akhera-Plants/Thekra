/**
 * Round 5 (§1 IA): the three tabs and every row of «المزيد» carry the names of the shared navigation map
 * (practice-core `NAV_FEATURES`) in Arabic and English, and their routes; the tab bar's pill (the current tab only);
 * the home doors' sizes per screen width.
 */

import { APP_MORE, NAV_FEATURES, createPlan, navFeature, navName, type Plan } from '@thekra/practice-core';
import ar from '../lib/i18n/ar.json';
import en from '../lib/i18n/en.json';
import { LAYOUT_TABS, MORE_MENU, TABS, moreAction, moreItem, moreMenuFor, moreTitleKey } from '../lib/nav/more-menu';
import { TAB_PILL, tabIconLook } from '../lib/nav/tab-bar';
import { HABITS_TABS, HABITS_TAB_FEATURE, LAYOUT_HABITS_TABS, byBand, dayPartOf, parseHabitsTab, parseLayoutHabitsTab } from '../lib/practice/hub-view';
import { DEFAULT_PREFS, SIGN_IN_REMINDER_DAYS, parsePrefs, signInReminderDue } from '../lib/practice/prefs';
import { HABITS_TABS as CORE_HABITS_TABS } from '@thekra/practice-core';
import { light } from '../theme/palette';
import { SMALL_PHONE, TABLET, doorLayout } from '../lib/home/door-layout';

const lookup = (dict: object, key: string): unknown =>
  key.split('.').reduce<unknown>((o, part) => (o as Record<string, unknown> | undefined)?.[part], dict);

describe('names and places follow the navigation map', () => {
  const items = MORE_MENU.flatMap((g) => g.items);

  it('names the three tabs as the map does, in both languages', () => {
    expect(TABS.map((tab) => tab.key)).toEqual(['home', 'habits', 'more']);
    for (const tab of TABS) {
      expect(lookup(ar, tab.labelKey)).toBe(navName(tab.key, 'ar'));
      expect(lookup(en, tab.labelKey)).toBe(navName(tab.key, 'en'));
    }
    expect(navFeature('habits')?.app).toBe('/habits');
    expect(navFeature('more')?.app).toBe('/more');
  });

  it('names every «المزيد» row as the map does and opens the map’s app route', () => {
    for (const item of items) {
      const f = navFeature(item.key);
      expect(f).toBeDefined();
      expect(lookup(ar, item.labelKey)).toBe(f!.ar);
      expect(lookup(en, item.labelKey)).toBe(f!.en);
      expect(item.path).toBe(f!.app);
    }
    // The settings group heading is the map's «الإعدادات».
    const settings = MORE_MENU.find((g) => g.key === 'settings')!;
    expect(lookup(ar, settings.titleKey)).toBe(navName('settings', 'ar'));
    expect(lookup(en, settings.titleKey)).toBe(navName('settings', 'en'));
  });

  it('lists the plan’s groups in order, each screen once, the settings rows last', () => {
    // Round 6 (practice-core APP_MORE): the web «المزيد» + «بستان العادات», then the settings rows; no «تصفّح النصوص», no people page.
    expect(items.map((i) => i.key)).toEqual([
      'strategies',
      'saved',
      'circles',
      'garden',
      'account',
      'privacy',
      'notifications',
      'prayer-times',
      'appearance',
      'about',
    ]);
    expect(items.map((i) => i.key)).toEqual([...APP_MORE.mine, ...APP_MORE.settings]);
    expect(new Set(items.map((i) => i.path)).size).toBe(items.length);
    // Every app feature of the map's settings group has a row (none is lost with the old settings tab).
    for (const f of NAV_FEATURES.filter((x) => x.group === 'settings' && x.parent === 'settings' && x.app)) {
      expect(items.some((i) => i.key === f.key)).toBe(true);
    }
  });

  it('names the five «عاداتي» tabs as the map does; `?tab=` opens one, old links still land, anything else «اليوم»', () => {
    // Round 6 (§2): «اليوم · العادات · الأعمال الدورية · محاسبتي · سجلّي», in the map's order (HABITS_TABS there).
    expect(HABITS_TABS.map((tab) => HABITS_TAB_FEATURE[tab])).toEqual([...CORE_HABITS_TABS]);
    for (const tab of HABITS_TABS) {
      const f = navFeature(HABITS_TAB_FEATURE[tab])!;
      expect(f.app).toBe(`/habits?tab=${tab}`);
      expect(lookup(ar, `habitsTab.tabs.${tab}`)).toBe(f.ar);
      expect(lookup(en, `habitsTab.tabs.${tab}`)).toBe(f.en);
    }
    expect(parseHabitsTab('review')).toBe('review');
    expect(parseHabitsTab(['record'])).toBe('record');
    expect(parseHabitsTab('habits')).toBe('habits');
    // Links from earlier builds and notifications.
    expect(parseHabitsTab('wird')).toBe('today');
    expect(parseHabitsTab('people')).toBe('periodic');
    expect(parseHabitsTab('stats')).toBe('today');
    expect(parseHabitsTab(undefined)).toBe('today');
    // «صلة الرحم والأحباب» opens inside «الأعمال الدورية», never a tab of its own.
    expect(navFeature('silat')?.app).toBe('/habits?tab=periodic');
  });

  it('asks a guest to sign in for members-only rows, never for reading or account rows', () => {
    // Round 6: «أهلي وناسي» and «تصفّح النصوص» are gone from the map.
    const saved = items.find((i) => i.key === 'saved')!;
    const about = items.find((i) => i.key === 'about')!;
    const account = items.find((i) => i.key === 'account')!;
    expect(moreAction(saved, false)).toEqual({ kind: 'signIn', next: '/favorites' });
    expect(moreAction(saved, true)).toEqual({ kind: 'open', href: '/favorites' });
    expect(moreAction(about, false)).toEqual({ kind: 'open', href: '/settings/about' });
    expect(moreAction(account, false)).toEqual({ kind: 'open', href: '/settings/account' });
    expect(items.some((i) => (i.key as string) === 'browse' || (i.key as string) === 'people')).toBe(false);
  });
});

describe('tab bar', () => {
  it('draws the soft pill behind the current tab only, the same for every tab', () => {
    expect(tabIconLook(true, light)).toEqual({ pill: light.primarySoft, strokeWidth: 1.8 });
    expect(tabIconLook(false, light)).toEqual({ pill: 'transparent', strokeWidth: 1.4 });
    // One rule, so no tab (formerly «ورد اليوم») keeps a pill while another is current.
    const tabs = TABS.map((tab) => tab.name);
    const current = 'habits';
    expect(tabs.filter((tab) => tabIconLook(tab === current, light).pill !== 'transparent')).toEqual(['habits']);
    expect(TAB_PILL.width).toBeGreaterThan(TAB_PILL.height);
  });
});

describe('home doors', () => {
  it('steps down on small phones, keeps one column on phones and two on tablets', () => {
    const small = doorLayout(SMALL_PHONE - 40);
    const phone = doorLayout(390);
    const tablet = doorLayout(TABLET + 168);
    expect(small.columns).toBe(1);
    expect(small.titleSize).toBeLessThan(phone.titleSize);
    expect(small.padding).toBeLessThan(phone.padding);
    expect(phone.columns).toBe(1);
    expect(tablet.columns).toBe(2);
    expect(doorLayout(1280).maxWidth).toBeLessThan(1280);
    for (const l of [small, phone, tablet]) expect(l.titleLine / l.titleSize).toBeGreaterThanOrEqual(1.5);
    // The plant has its own square, smaller on small phones, and always leaves most of the width to the words.
    expect(small.art).toBeLessThan(phone.art);
    for (const [w, l] of [[320, small], [390, phone], [768, tablet]] as const) expect(l.art).toBeLessThan((w / l.columns) * 0.3);
  });
});

describe('«شكل التطبيق للتجربة» (trial layouts)', () => {
  it('keeps the current app by default and reads only known layouts', () => {
    expect(DEFAULT_PREFS.homeLayout).toBe('current');
    expect(parsePrefs(null).homeLayout).toBe('current');
    expect(parsePrefs({ v: 1 }).homeLayout).toBe('current');
    expect(parsePrefs({ v: 1, homeLayout: 'x' }).homeLayout).toBe('current');
    expect(parsePrefs({ v: 1, homeLayout: 'a' }).homeLayout).toBe('a');
    expect(parsePrefs(JSON.stringify({ v: 1, homeLayout: 'b' })).homeLayout).toBe('b');
  });

  it('shows the current bar unchanged, and the trial bars with «الأبواب» and «حسابي»', () => {
    expect(LAYOUT_TABS.current).toEqual(TABS.map((tab) => tab.name));
    expect(LAYOUT_TABS.a).toEqual(['index', 'doors', 'more']);
    expect(LAYOUT_TABS.b).toEqual(['index', 'doors', 'habits', 'more']);
    expect(moreTitleKey('current')).toBe('tabs.more');
    expect(moreTitleKey('a')).toBe('tabs.account');
    expect(lookup(ar, 'tabs.account')).toBe('حسابي');
    expect(lookup(ar, 'tabs.doors')).toBe('الأبواب');
  });

  it('opens the trial tabs of «عاداتي» from their keys and the current ones', () => {
    for (const tab of LAYOUT_HABITS_TABS) expect(parseLayoutHabitsTab(tab)).toBe(tab);
    expect(parseLayoutHabitsTab(undefined)).toBe('all');
    expect(parseLayoutHabitsTab('nope')).toBe('all');
    expect(parseLayoutHabitsTab('constructor')).toBe('all');
    expect(parseLayoutHabitsTab('today')).toBe('all');
    expect(parseLayoutHabitsTab('wird')).toBe('all');
    expect(parseLayoutHabitsTab('periodic')).toBe('periodic');
    expect(parseLayoutHabitsTab('people')).toBe('periodic');
    expect(parseLayoutHabitsTab('kinship')).toBe('periodic');
    expect(parseLayoutHabitsTab('plan')).toBe('habits');
    expect(parseLayoutHabitsTab('review')).toBe('record');
    expect(parseLayoutHabitsTab(['record'])).toBe('record');
    // Back in the current app, the trial keys open the closest current tab.
    expect(parseHabitsTab('all')).toBe('today');
    expect(parseHabitsTab('prayers')).toBe('today');
    expect(parseHabitsTab('tawba')).toBe('habits');
    for (const tab of LAYOUT_HABITS_TABS) {
      expect(typeof lookup(ar, `homeLayout.habitsTabs.${tab}`)).toBe('string');
      expect(typeof lookup(en, `homeLayout.habitsTabs.${tab}`)).toBe('string');
    }
  });

  it('shows six tabs of «عاداتي» in reading order, «الكل» first', () => {
    expect(LAYOUT_HABITS_TABS).toEqual(['all', 'habits', 'prayers', 'tawba', 'periodic', 'record']);
    expect(LAYOUT_HABITS_TABS.map((tab) => lookup(ar, `homeLayout.habitsTabs.${tab}`))).toEqual(['الكل', 'عاداتي', 'فرائضي', 'توبتي', 'الأعمال الدورية', 'السجل']);
  });

  it('keeps «المحفوظات», the strategies, «أوقات الصلاة» and «صحبة» out of «حسابي» in the trial layouts only', () => {
    const hidden = ['saved', 'strategies', 'prayer-times', 'circles'];
    const keys = (layout: 'current' | 'a' | 'b') => moreMenuFor(layout).flatMap((g) => g.items.map((i) => i.key));
    expect(moreMenuFor('current')).toBe(MORE_MENU);
    for (const key of hidden) expect(keys('current')).toContain(key);
    for (const layout of ['a', 'b'] as const) {
      for (const key of hidden) expect(keys(layout)).not.toContain(key);
      expect(keys(layout)).toEqual(keys('current').filter((k) => !hidden.includes(k)));
    }
    // «الأبواب» opens «المحفوظات» the way «المزيد» did: a guest signs in first.
    expect(moreAction(moreItem('saved'), false)).toEqual({ kind: 'signIn', next: '/favorites' });
    expect(moreAction(moreItem('saved'), true)).toEqual({ kind: 'open', href: '/favorites' });
  });
});

describe('the guest sign-in reminder of the trial «عاداتي»', () => {
  const now = new Date('2026-12-11T09:00:00.000Z');
  const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000).toISOString();

  it('shows when never shown, then once every seven days', () => {
    expect(SIGN_IN_REMINDER_DAYS).toBe(7);
    expect(signInReminderDue(null, now)).toBe(true);
    expect(signInReminderDue(daysAgo(0), now)).toBe(false);
    expect(signInReminderDue(daysAgo(6.9), now)).toBe(false);
    expect(signInReminderDue(daysAgo(7), now)).toBe(true);
    // A device clock set back does not hold it back for good.
    expect(signInReminderDue(daysAgo(-3), now)).toBe(true);
  });

  it('keeps a stored time, drops anything else, and ignores the removed trial switches', () => {
    expect(DEFAULT_PREFS.signInReminderAt).toBeNull();
    expect(parsePrefs({ v: 1, signInReminderAt: daysAgo(2) }).signInReminderAt).toBe(daysAgo(2));
    for (const raw of [1, 'not a date', null, {}]) expect(parsePrefs({ v: 1, signInReminderAt: raw }).signInReminderAt).toBeNull();
    const old = parsePrefs(JSON.stringify({ v: 1, homeLayout: 'b', strategiesPlace: 3, messagesPlace: 2, momentIcon: 2 }));
    expect(old.homeLayout).toBe('b');
    for (const key of ['strategiesPlace', 'messagesPlace', 'momentIcon']) expect(key in old).toBe(false);
    expect(typeof lookup(ar, 'homeLayout.signInReminder')).toBe('string');
    expect(typeof lookup(en, 'homeLayout.signInReminder')).toBe('string');
    expect(typeof lookup(ar, 'auth.why.sync')).toBe('string');
    expect(typeof lookup(en, 'auth.prompt.sync.title')).toBe('string');
  });
});

describe('the trial «عاداتي» groups habits by part of the day', () => {
  const T = '2026-12-01T08:00:00.000Z';
  const plan = (id: string, slots: string[], slotAnchors?: ('after-fajr' | 'after-dhuhr' | 'after-maghrib' | null)[]): Plan => ({
    ...createPlan({ id, deedSlug: 'x', title: id, unit: 'minutes', amount: 5, activeDaysPerWeek: 7, slots, createdOn: '2026-12-01' }, T),
    ...(slotAnchors ? { slotAnchors } : {}),
  });

  it('uses the first slot: before 12:00 morning, before 18:00 daytime, then evening', () => {
    expect(dayPartOf(plan('a', ['06:30', '20:00']))).toBe('start');
    expect(dayPartOf(plan('b', ['11:59']))).toBe('start');
    expect(dayPartOf(plan('c', ['12:00']))).toBe('during');
    expect(dayPartOf(plan('d', ['17:59']))).toBe('during');
    expect(dayPartOf(plan('e', ['18:00']))).toBe('end');
    expect(dayPartOf({ ...plan('f', ['06:00']), slots: [] })).toBe('during');
  });

  it('resolves a prayer anchor with the day\'s prayer times', () => {
    const anchored = plan('m', ['18:20'], ['after-maghrib']);
    expect(dayPartOf(anchored)).toBe('end');
    expect(dayPartOf(anchored, { fajr: '05:30', dhuhr: '11:40', asr: '14:30', maghrib: '18:10', isha: '19:30' })).toBe('end');
    const dhuhr = plan('z', ['12:35'], ['after-dhuhr']);
    expect(dayPartOf(dhuhr, { fajr: '05:30', dhuhr: '11:20', asr: '14:30', maghrib: '16:50', isha: '18:10' })).toBe('start');
  });

  it('leaves out empty parts and keeps the order inside each', () => {
    const plans = [plan('e1', ['21:00']), plan('m1', ['06:00']), plan('m2', ['07:00'])];
    const parts = byBand(plans, (p) => dayPartOf(p));
    expect(parts.map((p) => p.band)).toEqual(['start', 'end']);
    expect(parts[0].items.map((p) => p.id)).toEqual(['m1', 'm2']);
    for (const band of ['start', 'during', 'end']) expect(typeof lookup(ar, `homeLayout.dayParts.${band}`)).toBe('string');
  });
});
