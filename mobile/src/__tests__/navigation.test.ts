/**
 * Round 5 (§1 IA) and owner 2026-12-11: the tabs and every row of «المزيد» carry the names of the shared navigation map
 * (practice-core `NAV_FEATURES`) in Arabic and English, and their routes; «حسابي» leaves out the rows that live
 * elsewhere; the six tabs of «عاداتي» and the links that open them; the tab bar's pill (the current tab only); the home
 * doors' sizes per screen width; the guest sign-in reminder.
 */

import { APP_MORE, NAV_FEATURES, createPlan, navFeature, navName, type Plan } from '@thekra/practice-core';
import ar from '../lib/i18n/ar.json';
import en from '../lib/i18n/en.json';
import { ACCOUNT_MENU, MORE_MENU, moreAction, moreItem } from '../lib/nav/more-menu';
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

  it('names «الرئيسية» and «عاداتي» as the map does, and «الأبواب» and «حسابي» in both languages', () => {
    for (const key of ['home', 'habits'] as const) {
      expect(lookup(ar, `tabs.${key}`)).toBe(navName(key, 'ar'));
      expect(lookup(en, `tabs.${key}`)).toBe(navName(key, 'en'));
    }
    expect(lookup(ar, 'tabs.doors')).toBe('الأبواب');
    expect(lookup(ar, 'tabs.account')).toBe('حسابي');
    expect(typeof lookup(en, 'tabs.doors')).toBe('string');
    expect(typeof lookup(en, 'tabs.account')).toBe('string');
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
    // «بستان العادات» is a tab of «سجلّي» and nowhere else (owner round 10): the tab carries the map's name.
    expect(lookup(ar, 'habitsHub.record.gardenTab')).toBe(navName('garden', 'ar'));
    expect(lookup(en, 'habitsHub.record.gardenTab')).toBe(navName('garden', 'en'));
    expect(navFeature('garden')).toMatchObject({ parent: 'record', app: '/habits?tab=record', web: '/practice/record' });
    // The settings group heading is the map's «الإعدادات».
    const settings = MORE_MENU.find((g) => g.key === 'settings')!;
    expect(lookup(ar, settings.titleKey)).toBe(navName('settings', 'ar'));
    expect(lookup(en, settings.titleKey)).toBe(navName('settings', 'en'));
  });

  it('lists the plan’s groups in order, each screen once, the settings rows last', () => {
    // Round 6 (practice-core APP_MORE): the web «المزيد», then the settings rows; no «تصفّح النصوص», no people page, no garden (round 10).
    expect(items.map((i) => i.key)).toEqual([
      'strategies',
      'saved',
      'circles',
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

  it('keeps the map’s five «عاداتي» links (`?tab=` round-6 keys, with their names); old links still land', () => {
    // Round 6 (§2): the map links «اليوم · العادات · الأعمال الدورية · محاسبة النفس · سجلّي» (HABITS_TABS there); each opens
    // one of the six tabs (parseLayoutHabitsTab, below).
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
    const tabs = ['index', 'doors', 'habits', 'more'];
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

describe('«عاداتي» and «حسابي»', () => {
  it('opens the six tabs of «عاداتي» from their keys, the round-6 keys and older links', () => {
    for (const tab of LAYOUT_HABITS_TABS) expect(parseLayoutHabitsTab(tab)).toBe(tab);
    expect(parseLayoutHabitsTab(undefined)).toBe('all');
    expect(parseLayoutHabitsTab('nope')).toBe('all');
    expect(parseLayoutHabitsTab('constructor')).toBe('all');
    // Notifications, widgets and the nav map still link with the round-6 keys.
    expect(parseLayoutHabitsTab('today')).toBe('all');
    expect(parseLayoutHabitsTab('wird')).toBe('all');
    expect(parseLayoutHabitsTab('habits')).toBe('habits');
    expect(parseLayoutHabitsTab('periodic')).toBe('periodic');
    expect(parseLayoutHabitsTab('people')).toBe('periodic');
    expect(parseLayoutHabitsTab('kinship')).toBe('periodic');
    expect(parseLayoutHabitsTab('plan')).toBe('habits');
    expect(parseLayoutHabitsTab('review')).toBe('record');
    expect(parseHabitsTab('review')).toBe('review');
    expect(parseLayoutHabitsTab(['record'])).toBe('record');
    for (const tab of HABITS_TABS) expect(LAYOUT_HABITS_TABS).toContain(parseLayoutHabitsTab(tab));
    for (const tab of LAYOUT_HABITS_TABS) {
      expect(typeof lookup(ar, `homeLayout.habitsTabs.${tab}`)).toBe('string');
      expect(typeof lookup(en, `homeLayout.habitsTabs.${tab}`)).toBe('string');
    }
  });

  it('shows six tabs of «عاداتي» in reading order, «الكل» first', () => {
    expect(LAYOUT_HABITS_TABS).toEqual(['all', 'habits', 'prayers', 'tawba', 'periodic', 'record']);
    expect(LAYOUT_HABITS_TABS.map((tab) => lookup(ar, `homeLayout.habitsTabs.${tab}`))).toEqual(['الكل', 'عاداتي', 'فرائضي', 'توباتي', 'الأعمال الدورية', 'سجلّي']);
  });

  it('keeps «المحفوظات», the strategies, «أوقات الصلاة» and «صحبة» out of «حسابي»', () => {
    const hidden = ['saved', 'strategies', 'prayer-times', 'circles'];
    const keys = ACCOUNT_MENU.flatMap((g) => g.items.map((i) => i.key));
    for (const key of hidden) expect(keys).not.toContain(key);
    expect(keys).toEqual(MORE_MENU.flatMap((g) => g.items.map((i) => i.key)).filter((k) => !hidden.includes(k)));
    // «الأبواب» opens «المحفوظات» the way «المزيد» did: a guest signs in first.
    expect(moreAction(moreItem('saved'), false)).toEqual({ kind: 'signIn', next: '/favorites' });
    expect(moreAction(moreItem('saved'), true)).toEqual({ kind: 'open', href: '/favorites' });
  });
});

describe('the guest sign-in reminder of «عاداتي»', () => {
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
    // The trial layout switch («شكل التطبيق للتجربة») and its three options are gone; old devices still read.
    for (const homeLayout of ['current', 'a', 'b', 'x']) {
      const old = parsePrefs(JSON.stringify({ v: 1, homeLayout, strategiesPlace: 3, messagesPlace: 2, momentIcon: 2, showHijri: true }));
      expect(old.showHijri).toBe(true);
      for (const key of ['homeLayout', 'strategiesPlace', 'messagesPlace', 'momentIcon']) expect(key in old).toBe(false);
    }
    expect('homeLayout' in DEFAULT_PREFS).toBe(false);
    expect(typeof lookup(ar, 'homeLayout.signInReminder')).toBe('string');
    expect(typeof lookup(en, 'homeLayout.signInReminder')).toBe('string');
    expect(typeof lookup(ar, 'auth.why.sync')).toBe('string');
    expect(typeof lookup(en, 'auth.prompt.sync.title')).toBe('string');
  });
});

describe('«عاداتي › عاداتي» groups habits by part of the day', () => {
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

  it('puts a time between midnight and fajr in the evening: الوتر at 03:00, 22:00 and 23:00 is not «الصباح» (round 9 ت-1)', () => {
    expect(dayPartOf(plan('w', ['03:00', '22:00', '23:00']))).toBe('end');
    expect(dayPartOf(plan('q', ['02:30']), { fajr: '04:50', dhuhr: '11:40', asr: '14:30', maghrib: '17:10', isha: '18:30' })).toBe('end');
    expect(dayPartOf(plan('f', ['05:10']), { fajr: '04:50', dhuhr: '11:40', asr: '14:30', maghrib: '17:10', isha: '18:30' })).toBe('start');
    expect(dayPartOf(plan('a', ['04:00'], ['after-fajr']), { fajr: '03:40', dhuhr: '11:40', asr: '14:30', maghrib: '19:10', isha: '20:30' })).toBe('start');
  });

  it('leaves out empty parts and keeps the order inside each', () => {
    const plans = [plan('e1', ['21:00']), plan('m1', ['06:00']), plan('m2', ['07:00'])];
    const parts = byBand(plans, (p) => dayPartOf(p));
    expect(parts.map((p) => p.band)).toEqual(['start', 'end']);
    expect(parts[0].items.map((p) => p.id)).toEqual(['m1', 'm2']);
    for (const band of ['start', 'during', 'end']) expect(typeof lookup(ar, `homeLayout.dayParts.${band}`)).toBe('string');
  });
});
