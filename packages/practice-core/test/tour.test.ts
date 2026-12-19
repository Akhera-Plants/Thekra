import { describe, expect, it } from 'vitest';
import { appTourSteps, TOUR_STORAGE_KEY, TOUR_VIDEO_URL, WEB_TOUR_STEPS } from '../src/index.js';

describe('tour', () => {
  it('keeps the website tour to three steps, the account last', () => {
    expect(WEB_TOUR_STEPS).toEqual(['doors', 'habits', 'account']);
  });

  it('shows «لحظة مجاهدة» only to a member, before «حسابي»', () => {
    expect(appTourSteps({ signedIn: false })).toEqual(['doors', 'habits', 'account']);
    expect(appTourSteps({ signedIn: true })).toEqual(['doors', 'habits', 'moment', 'account']);
  });

  it('never runs longer than four steps', () => {
    expect(appTourSteps({ signedIn: true }).length).toBeLessThanOrEqual(4);
    expect(WEB_TOUR_STEPS.length).toBeLessThanOrEqual(4);
  });

  it('has a versioned device key and, when set, an https video link', () => {
    expect(TOUR_STORAGE_KEY).toMatch(/^thekra\.tour\.v\d+$/);
    if (TOUR_VIDEO_URL !== null) expect(TOUR_VIDEO_URL).toMatch(/^https:\/\//);
  });
});
