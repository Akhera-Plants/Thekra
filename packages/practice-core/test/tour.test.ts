import { describe, expect, it } from 'vitest';
import { HABITS_TOUR_STEPS, HABITS_TOUR_STORAGE_KEY } from '../src/index.js';

describe('habits tour', () => {
  it('starts with the tabs and ends with «رسائلي»', () => {
    expect(HABITS_TOUR_STEPS[0]).toBe('tabs');
    expect(HABITS_TOUR_STEPS.at(-1)).toBe('messages');
  });

  it('never repeats a step and stays short', () => {
    expect(new Set(HABITS_TOUR_STEPS).size).toBe(HABITS_TOUR_STEPS.length);
    expect(HABITS_TOUR_STEPS.length).toBeLessThanOrEqual(6);
  });

  it('has a versioned device key', () => {
    expect(HABITS_TOUR_STORAGE_KEY).toMatch(/^thekra\.habitsTour\.v\d+$/);
  });
});
