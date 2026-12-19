// Beta notes (2026-12): «محاسبتي» (the synced review day, the home card, the weekly questions) and «رسائلي إلى نفسي»
// (where a message shows again, the writing suggestions).
import { describe, expect, it } from 'vitest';
import {
  addSelfMessage,
  adoptHeartReviewDay,
  applyServerChanges,
  createPlan,
  DEFAULT_REVIEW_DAY,
  dayMessage,
  emptyHeart,
  emptyStore,
  homeReviewInvite,
  localChanges,
  logForDay,
  messageMoments,
  parseHeart,
  parseStore,
  reviewDayOf,
  saveWeeklyReview,
  selfMessagePrompt,
  selfMessagesFor,
  serializeHeart,
  serializeStore,
  setDayState,
  setHeartPrefs,
  setHomeSections,
  setHomeSectionVisible,
  setReviewDay,
  setSelfMessageMoments,
  settingsContent,
  updatePlan,
  updateSettings,
  upsertPlan,
  WEEKLY_PROMPT_KEYS,
  weeklyPrompts,
  type Plan,
  type Store,
} from '../src/index.js';

const NOW = '2026-12-10T08:00:00.000Z';
const at = (n: number) => new Date(Date.parse(NOW) + n * 1000).toISOString();
/** A Friday (the default review day) and the days around it. */
const FRIDAY = '2026-12-18';
const THURSDAY = '2026-12-17';
const SATURDAY = '2026-12-19';

function plan(id: string, extra: Partial<Plan> = {}): Plan {
  return {
    ...createPlan({ id, deedSlug: 'x', title: id, unit: 'minutes', amount: 10, activeDaysPerWeek: 7, slots: ['09:00'], createdOn: '2026-12-01' }, NOW),
    ...extra,
  };
}

function storeOf(...plans: Plan[]): Store {
  return plans.reduce((s, p) => upsertPlan(s, p, NOW), emptyStore());
}

describe('«محاسبتي»: the review day in the synced settings', () => {
  it('defaults to Friday, is stored only when another day, and throws on an invalid day', () => {
    const s = emptyStore();
    expect(reviewDayOf(s)).toBe(DEFAULT_REVIEW_DAY);
    const thursday = setReviewDay(s, 4, at(1));
    expect(thursday.settings.reviewDay).toBe(4);
    expect(reviewDayOf(thursday)).toBe(4);
    expect(setReviewDay(thursday, 4, at(2))).toBe(thursday);
    const back = setReviewDay(thursday, 5, at(3));
    expect(back.settings.reviewDay).toBeUndefined();
    expect(back.settings.updatedAt).toBe(at(3));
    expect(() => setReviewDay(s, 7)).toThrow(RangeError);
    expect(() => updateSettings(s, { reviewDay: 1.5 })).toThrow(RangeError);
  });

  it('parses stored data defensively: old settings (no day) read as Friday, bad values are dropped', () => {
    const stored = JSON.parse(serializeStore(setReviewDay(emptyStore(), 0, at(1))));
    expect(parseStore(JSON.stringify(stored)).settings.reviewDay).toBe(0);
    for (const bad of [9, -1, '3', null, 5]) {
      expect(parseStore(JSON.stringify({ ...stored, settings: { ...stored.settings, reviewDay: bad } })).settings.reviewDay).toBeUndefined();
    }
    const old = { ...stored, settings: { hijriOffset: 0, updatedAt: at(1) } };
    expect(reviewDayOf(parseStore(JSON.stringify(old)))).toBe(5);
  });

  it('syncs: sent with the settings, part of the content only when not Friday, and taken from the server', () => {
    const s = setReviewDay(emptyStore(), 2, at(1));
    expect(localChanges(s).settings?.reviewDay).toBe(2);
    expect(localChanges(emptyStore()).settings).toBeUndefined();
    // Older content (no day) is unchanged, so acks of settings without it stay valid.
    expect(settingsContent({ hijriOffset: 0 })).toBe(settingsContent({ hijriOffset: 0, reviewDay: 5 }));
    expect(settingsContent({ hijriOffset: 0, reviewDay: 2 })).toContain('"reviewDay":2');
    const base = { serverTime: at(9), plans: [], logs: [], relatives: [], contacts: [] };
    const wire = { hijriOffset: 0, reminderTimes: [], freeMinutesPerDay: null, excusedDays: [], clientUpdatedAt: at(5) };
    const synced = applyServerChanges(emptyStore(), { ...base, settings: { ...wire, reviewDay: 3 } });
    expect(reviewDayOf(synced)).toBe(3);
    // An older server or client omits it: Friday.
    expect(reviewDayOf(applyServerChanges(s, { ...base, settings: wire }))).toBe(5);
    // An invalid day refuses the whole record (like every other settings field).
    expect(reviewDayOf(applyServerChanges(s, { ...base, settings: { ...wire, reviewDay: 8 } }))).toBe(2);
  });

  it('moves a device’s earlier choice (HeartPrefs.reviewDay) into the settings once', () => {
    const heart = setHeartPrefs(emptyHeart(), { reviewDay: 4 });
    const moved = adoptHeartReviewDay(emptyStore(), heart, at(1));
    expect(moved && reviewDayOf(moved.store)).toBe(4);
    expect(moved?.heart.prefs.reviewDay).toBe(DEFAULT_REVIEW_DAY);
    expect(moved && adoptHeartReviewDay(moved.store, moved.heart)).toBeNull();
    // Settings that hold a day already keep it; the device pref is still reset.
    const other = adoptHeartReviewDay(setReviewDay(emptyStore(), 1, at(0)), heart, at(1));
    expect(other && reviewDayOf(other.store)).toBe(1);
    expect(other?.heart.prefs.reviewDay).toBe(DEFAULT_REVIEW_DAY);
    expect(adoptHeartReviewDay(emptyStore(), emptyHeart())).toBeNull();
  });
});

describe('«محاسبتي»: the home card', () => {
  const store = storeOf(plan('a'));

  it('shows on the review day only, until that week is saved, for someone with habits', () => {
    const heart = emptyHeart();
    expect(homeReviewInvite(heart, store, FRIDAY, '08:00', true)).toBe(true);
    expect(homeReviewInvite(heart, store, FRIDAY, '23:30', false)).toBe(true);
    expect(homeReviewInvite(heart, store, THURSDAY, '08:00', true)).toBe(false);
    // The next morning still offers the review on «اليوم», not on the home.
    expect(homeReviewInvite(heart, store, SATURDAY, '09:00', true)).toBe(false);
    expect(homeReviewInvite(heart, emptyStore(), FRIDAY, '08:00', true)).toBe(false);
    const saved = saveWeeklyReview(heart, { weekOf: FRIDAY, steady: [], weak: [] }, NOW);
    expect(homeReviewInvite(saved, store, FRIDAY, '10:00', true)).toBe(false);
    expect(homeReviewInvite(setHeartPrefs(heart, { fridayReview: false }), store, FRIDAY, '08:00', true)).toBe(false);
  });

  it('follows the chosen day and the member’s home sections', () => {
    const heart = emptyHeart();
    const thursday = setReviewDay(store, 4, at(1));
    expect(homeReviewInvite(heart, thursday, THURSDAY, '08:00', true)).toBe(true);
    expect(homeReviewInvite(heart, thursday, FRIDAY, '08:00', true)).toBe(false);
    const hidden = setHomeSections(store, setHomeSectionVisible(null, 'weekly-review', false), at(2));
    expect(homeReviewInvite(heart, hidden, FRIDAY, '08:00', true)).toBe(false);
    // A visitor's page is the fixed default one.
    expect(homeReviewInvite(heart, hidden, FRIDAY, '08:00', false)).toBe(true);
  });

  it('weekly questions: two at a time, the same all week, another pair the next week, all six in three weeks', () => {
    const week = weeklyPrompts(FRIDAY);
    expect(week).toHaveLength(2);
    expect(weeklyPrompts(SATURDAY)).toEqual(weeklyPrompts('2026-12-23'));
    const seen = new Set<string>();
    for (let i = 0; i < 3; i++) {
      const pair = weeklyPrompts(new Date(Date.parse(`${FRIDAY}T00:00:00Z`) + i * 7 * 86_400_000).toISOString().slice(0, 10));
      expect(pair[0]).not.toBe(pair[1]);
      pair.forEach((k) => seen.add(k));
    }
    expect([...seen].sort()).toEqual([...WEEKLY_PROMPT_KEYS].sort());
  });
});

describe('«رسائلي إلى نفسي»: where a message shows again', () => {
  it('old messages (no choice) show in «لحظة مجاهدة» only; the choice is kept in order, the default stored as absent', () => {
    const old = { v: 1, prefs: {}, intentions: [], evenings: [], weekly: [], pledges: [], messages: [{ id: 'm1', text: 'تذكّر', createdAt: NOW, updatedAt: NOW }] };
    const heart = parseHeart(JSON.stringify(old));
    expect(heart.messages?.[0]?.showOn).toBeUndefined();
    expect(messageMoments(heart.messages![0]!)).toEqual(['moment']);
    let h = addSelfMessage(heart, { id: 'm2', text: 'ارجع', showOn: ['hardDay', 'slip', 'hardDay'] }, at(1));
    expect(h.messages?.find((m) => m.id === 'm2')?.showOn).toEqual(['slip', 'hardDay']);
    h = addSelfMessage(h, { id: 'm3', text: 'لنفسي', showOn: [] }, at(2));
    h = addSelfMessage(h, { id: 'm4', text: 'كالمعتاد', showOn: ['moment'] }, at(3));
    expect(h.messages?.find((m) => m.id === 'm4')?.showOn).toBeUndefined();
    const back = parseHeart(serializeHeart(h));
    expect(back.messages?.map((m) => m.showOn)).toEqual([undefined, ['slip', 'hardDay'], [], undefined]);
    expect(selfMessagesFor(back, 'moment').map((m) => m.id)).toEqual(['m4', 'm1']);
    expect(selfMessagesFor(back, 'slip').map((m) => m.id)).toEqual(['m2']);
    // Unknown moments are dropped; a non-array is the default.
    const odd = parseHeart(JSON.stringify({ ...old, messages: [{ ...old.messages[0], showOn: ['nope', 'slip'] }, { id: 'm5', text: 'x', createdAt: NOW, updatedAt: NOW, showOn: 'slip' }] }));
    expect(odd.messages?.map((m) => messageMoments(m))).toEqual([['slip'], ['moment']]);
  });

  it('changes where a message shows; unchanged or unknown is a no-op', () => {
    let h = addSelfMessage(emptyHeart(), { id: 'm1', text: 'تذكّر' }, at(1));
    expect(setSelfMessageMoments(h, 'm1', ['moment'], at(2))).toBe(h);
    expect(setSelfMessageMoments(h, 'nope', ['slip'], at(2))).toBe(h);
    h = setSelfMessageMoments(h, 'm1', ['slip', 'moment'], at(3));
    expect(h.messages?.[0]).toMatchObject({ showOn: ['moment', 'slip'], updatedAt: at(3) });
    h = setSelfMessageMoments(h, 'm1', ['moment'], at(4));
    expect(h.messages?.[0]?.showOn).toBeUndefined();
  });

  it('«اليوم»: a hard-day message on a hard day; a slip message while a habit missed yesterday is not done yet', () => {
    const today = '2026-12-10';
    const yesterday = '2026-12-09';
    let store = storeOf(plan('a'), plan('b'));
    for (const id of ['a', 'b']) store = updatePlan(store, id, (p) => logForDay(p, '2026-12-08', 10, today, NOW), NOW);
    store = updatePlan(store, 'b', (p) => logForDay(p, yesterday, 10, today, NOW), NOW);
    let h = addSelfMessage(emptyHeart(), { id: 'moment', text: 'في اللحظة' }, at(1));
    // Only moment messages: nothing on «اليوم».
    expect(dayMessage(h, store, today)).toBeNull();
    h = addSelfMessage(h, { id: 'slip', text: 'عُد ولا تيأس', showOn: ['slip'] }, at(2));
    expect(dayMessage(h, store, today)).toMatchObject({ moment: 'slip', message: { id: 'slip' } });
    // A message written for the missed habit comes first.
    h = addSelfMessage(h, { id: 'slip-a', text: 'لهذه العادة', planId: 'a', showOn: ['slip'] }, at(3));
    expect(dayMessage(h, store, today)?.message.id).toBe('slip-a');
    // Periodic acts are never a slip; once today is logged, the card goes.
    expect(dayMessage(h, store, today, { isPeriodicAct: (p) => p.id === 'a' })).toBeNull();
    const logged = updatePlan(store, 'a', (p) => logForDay(p, today, 10, today, NOW), NOW);
    expect(dayMessage(h, logged, today)).toBeNull();
    // A hard day: a hard-day message wins; without one, the slip message still shows.
    const hard = setDayState(store, today, 'busy', today, at(4));
    expect(dayMessage(h, hard, today)?.moment).toBe('slip');
    h = addSelfMessage(h, { id: 'hard', text: 'يوم صعب ويمضي', showOn: ['hardDay'] }, at(5));
    expect(dayMessage(h, hard, today)).toMatchObject({ moment: 'hardDay', message: { id: 'hard' } });
    expect(dayMessage(h, logged, today)).toBeNull();
  });

  it('writing suggestions turn with the seed', () => {
    expect(selfMessagePrompt(0)).toBe('whyStarted');
    expect(selfMessagePrompt(1)).toBe('remember');
    expect(selfMessagePrompt(5)).toBe('remember');
    expect(selfMessagePrompt(-1)).toBe('return');
  });
});
