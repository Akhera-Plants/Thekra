/**
 * «السماح بتصوير شاشات تخفَّف» (owner round 10): off by default, kept on the device, and one block shared by every part of
 * the app that shows a sin: the first asks for it, the last to leave lifts it.
 */

const mockCalls: string[] = [];
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('../lib/practice/practice-store', () => ({ usePracticeStore: jest.fn() }));
jest.mock('expo-screen-capture', () => {
  const call = (name: string) => jest.fn(async () => void mockCalls.push(name));
  return {
    preventScreenCaptureAsync: call('prevent'),
    allowScreenCaptureAsync: call('allow'),
    enableAppSwitcherProtectionAsync: call('hide'),
    disableAppSwitcherProtectionAsync: call('show'),
  };
});

import { Platform } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { DEFAULT_PREFS, parsePrefs } from '../lib/practice/prefs';
import { holdShield, releaseShield } from '../lib/practice/use-sin-screen-shield';

beforeEach(() => {
  mockCalls.length = 0;
  Platform.OS = 'ios';
});

describe('capture pref', () => {
  it('blocks by default, and keeps the member’s choice', () => {
    expect(DEFAULT_PREFS.sinScreenCapture).toBe(false);
    expect(parsePrefs(JSON.stringify({ v: 1 })).sinScreenCapture).toBe(false);
    expect(parsePrefs(JSON.stringify({ v: 1, sinScreenCapture: 'yes' })).sinScreenCapture).toBe(false);
    expect(parsePrefs(JSON.stringify({ ...DEFAULT_PREFS, sinScreenCapture: true })).sinScreenCapture).toBe(true);
  });
});

describe('the block', () => {
  it('stays until the last part that shows a sin leaves', async () => {
    await holdShield('screen');
    await holdShield('sheet');
    await releaseShield('sheet');
    expect(mockCalls).toEqual(['prevent', 'hide']);
    await releaseShield('screen');
    expect(mockCalls).toEqual(['prevent', 'hide', 'allow', 'show']);
    await releaseShield('screen');
    expect(mockCalls).toHaveLength(4);
  });

  it('ends blocked after a quick leave and return', async () => {
    void holdShield('a');
    void releaseShield('a');
    await holdShield('a');
    expect(mockCalls).toEqual(['prevent', 'hide', 'allow', 'show', 'prevent', 'hide']);
    await releaseShield('a');
  });

  it('asks Android for its one flag only', async () => {
    Platform.OS = 'android';
    await holdShield('a');
    await releaseShield('a');
    expect(mockCalls).toEqual(['prevent', 'allow']);
  });

  it('does not hold a screen back when the phone refuses', async () => {
    jest.mocked(ScreenCapture.preventScreenCaptureAsync).mockRejectedValueOnce(new Error('no window'));
    await expect(holdShield('a')).resolves.toBeUndefined();
    await releaseShield('a');
  });
});
