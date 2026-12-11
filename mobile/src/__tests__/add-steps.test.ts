/**
 * «أضف» per layout (habits-view.ts): the current app keeps its four steps; the trial layouts ask one question a step,
 * drop «يوم صعب» for a periodic act, and fill the loop's «بعد ماذا» from the prayer chosen in «الوقت». Every step has
 * its one-word label in both languages.
 */

import ar from '../lib/i18n/ar.json';
import en from '../lib/i18n/en.json';
import { addSteps, cueFromSlots, HARD_DAY_PLANS, loopFromAnswers } from '../lib/practice/habits-view';

describe('add steps', () => {
  it('keeps the current app as it was', () => {
    expect(addSteps(false, false)).toEqual(['what', 'amount', 'message', 'review']);
    expect(addSteps(false, true)).toEqual(['what', 'amount', 'review']);
  });

  it('gives the trial layouts five steps, four for a periodic act', () => {
    expect(addSteps(true, false)).toEqual(['what', 'time', 'amount', 'hardDay', 'review']);
    expect(addSteps(true, true)).toEqual(['what', 'time', 'amount', 'review']);
  });

  it('opens a preselected habit on the second step', () => {
    expect(addSteps(false, false)[1]).toBe('amount');
    expect(addSteps(true, false)[1]).toBe('time');
  });

  it('labels every step in both languages, one or two short words', () => {
    for (const lang of [ar, en]) {
      const labels = lang.habitsHub.add.trialSteps as Record<string, string>;
      for (const step of addSteps(true, false)) {
        expect(labels[step]).toBeTruthy();
        expect(labels[step]?.split(' ').length).toBeLessThanOrEqual(2);
      }
      const plans = lang.habitsHub.add.hardDay.plans as Record<string, string>;
      for (const key of HARD_DAY_PLANS) expect(plans[key]).toBeTruthy();
    }
  });
});

describe('the loop cue from the chosen prayer', () => {
  it('names the first prayer chosen', () => {
    expect(cueFromSlots(['06:30', 'after-fajr', 'after-isha'], 'ar')).toBe('بعد الفجر');
    expect(cueFromSlots(['after-maghrib'], 'en')).toMatch(/Maghrib/);
  });

  it('is empty with fixed times only, so no loop is saved without a plan', () => {
    expect(cueFromSlots(['06:30', '21:00'], 'ar')).toBe('');
    expect(loopFromAnswers({ after: cueFromSlots(['06:30'], 'ar'), ifBlocked: '' }, 'الأذكار', 'id1', '2026-12-11T10:00:00.000Z')).toBeNull();
    expect(loopFromAnswers({ after: cueFromSlots(['after-fajr'], 'ar'), ifBlocked: '' }, 'الأذكار', 'id1', '2026-12-11T10:00:00.000Z')?.cue).toBe('بعد الفجر');
  });
});
