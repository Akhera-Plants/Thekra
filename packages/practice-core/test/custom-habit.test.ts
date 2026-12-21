/**
 * «عادة ليست في القائمة» (owner request 2026-12-19): a habit the member names runs on a catalog-shaped template, becomes
 * a plain plan with no deed page or evidence, and counts as a habit (never a periodic act).
 */
import { describe, expect, it } from 'vitest';
import {
  catalogMatchesFor,
  cleanCustomHabitTitle,
  createPlan,
  CUSTOM_HABIT_KEY,
  CUSTOM_HABIT_TITLE_MAX,
  customHabitTemplate,
  emptyStore,
  foldHabitName,
  formatPlanAmount,
  habitListRows,
  isCustomPeriodic,
  upsertPlan,
  validatePlan,
  withCustomPeriodic,
  type Plan,
} from '../src/index.js';

const NOW = '2026-12-19T08:00:00.000Z';

function planOf(title: string, unit: 'times' | 'minutes'): Plan {
  const habit = customHabitTemplate(title, unit);
  return createPlan(
    {
      id: 'p1',
      habitKey: habit.key,
      deedSlug: habit.deed,
      title: habit.titleAr,
      unit: habit.unit,
      amount: habit.start.far,
      activeDaysPerWeek: 3,
      slots: habit.defaultSlots,
      createdOn: '2026-12-19',
      rule: habit.defaultRule,
    },
    NOW,
  );
}

describe('customHabitTemplate', () => {
  it('counts times once a day and minutes from the lecture’s small start', () => {
    expect(customHabitTemplate('شرب الماء', 'times')).toMatchObject({
      key: CUSTOM_HABIT_KEY,
      deed: CUSTOM_HABIT_KEY,
      unit: 'times',
      unitLabelAr: 'مرة',
      start: { far: 1, near: 1 },
      defaultRule: { kind: 'daily' },
      evidence: [],
    });
    expect(customHabitTemplate('القراءة', 'minutes')).toMatchObject({ unit: 'minutes', unitLabelAr: 'دقيقة', start: { far: 2, near: 5 } });
  });

  it('stores the name cleaned, in both languages; a plan without a name is refused', () => {
    const habit = customHabitTemplate('  المشي\nبعد العصر ', 'times');
    expect(habit.titleAr).toBe('المشي بعد العصر');
    expect(habit.titleEn).toBe('المشي بعد العصر');
    expect(customHabitTemplate('   ', 'times').titleAr).toBe('');
    expect(() => planOf('   ', 'times')).toThrow(RangeError);
  });

  it('cuts the name to its limit and drops hidden direction marks', () => {
    expect(cleanCustomHabitTitle('ب'.repeat(CUSTOM_HABIT_TITLE_MAX + 9))).toBe('ب'.repeat(CUSTOM_HABIT_TITLE_MAX));
    expect(cleanCustomHabitTitle('‮قراءة‬')).toBe('قراءة');
    expect(cleanCustomHabitTitle(7)).toBeNull();
  });
});

describe('a plan from a habit the member named', () => {
  it('is a valid plan of its own key, never a custom periodic act', () => {
    const plan = planOf('قراءة كتاب', 'minutes');
    expect(validatePlan(plan)).toBeNull();
    expect(plan.habitKey).toBe(CUSTOM_HABIT_KEY);
    expect(isCustomPeriodic(plan)).toBe(false);
    expect(withCustomPeriodic()(plan)).toBe(false);
  });

  it('shows in «العادات» like any habit', () => {
    const store = upsertPlan(emptyStore(), planOf('قراءة كتاب', 'minutes'));
    expect(habitListRows(store, [])).toEqual([{ kind: 'habit', plan: store.plans[0] }]);
  });

  it('reads its amount in the template’s words', () => {
    const minutes = customHabitTemplate('قراءة كتاب', 'minutes');
    const times = customHabitTemplate('شرب الماء', 'times');
    expect(formatPlanAmount(5, minutes.unit, minutes.unitLabelAr, 'ar')).toBe('5 دقائق');
    expect(formatPlanAmount(1, times.unit, times.unitLabelAr, 'ar')).toBe('مرة واحدة');
    expect(formatPlanAmount(3, times.unit, times.unitLabelAr, 'ar')).toBe('3 مرات');
  });
});

describe('a typed name against the catalog (owner round 8, W6)', () => {
  const CATALOG = [
    { key: 'duha', titleAr: 'صلاة الضحى', titleEn: 'Duha prayer' },
    { key: 'witr', titleAr: 'صلاة الوتر', titleEn: 'Witr prayer' },
    { key: 'deed-sidq', titleAr: 'الصدق', titleEn: 'Truthfulness' },
    { key: 'quran', titleAr: 'تلاوة القرآن', titleEn: 'Reciting the Quran' },
  ];

  it('folds the spelling: diacritics, alef forms, ta marbuta, alef maqsura and «ال»', () => {
    expect(foldHabitName('  صَلاةُ الضُّحَى ')).toBe(foldHabitName('صلاه ضحي'));
    expect(foldHabitName('تلاوة القرآن')).toBe(foldHabitName('تلاوه قران'));
    expect(foldHabitName('Duha  Prayer!')).toBe('duha prayer');
    expect(foldHabitName('،.؟')).toBe('');
  });

  it('finds the same habit however it is spelled, and offers it instead of a new one', () => {
    expect(catalogMatchesFor('صلاه الضحي', CATALOG).exact?.key).toBe('duha');
    expect(catalogMatchesFor('صدق', CATALOG).exact?.key).toBe('deed-sidq');
    expect(catalogMatchesFor('witr prayer', CATALOG).exact?.key).toBe('witr');
  });

  it('offers similar habits beside a name that is not one of them, and nothing for a short or empty name', () => {
    const prayer = catalogMatchesFor('صلاة', CATALOG);
    expect(prayer.exact).toBeNull();
    expect(prayer.similar.map((h) => h.key)).toEqual(['duha', 'witr']);
    expect(catalogMatchesFor('قراءة سورة الكهف', CATALOG)).toEqual({ exact: null, similar: [] });
    expect(catalogMatchesFor('صل', CATALOG).similar).toEqual([]);
    expect(catalogMatchesFor('  ', CATALOG)).toEqual({ exact: null, similar: [] });
  });

  it('starts a named habit at 10:00 by default (owner round 8, W9)', () => {
    expect(customHabitTemplate('المشي', 'minutes').defaultSlots).toEqual(['10:00']);
  });
});
