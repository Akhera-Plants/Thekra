/**
 * No capture of the screens that show the member's «تخفَّف» (owner round 10, in place of round 3's «screenshots are never
 * blocked»): a screenshot, a recording and the picture in the recent apps are blocked while such a screen is in front,
 * and allowed again as soon as it leaves. `prefs.sinScreenCapture` («السماح بتصوير شاشات تخفَّف», off by default, on this
 * device only) turns the whole of it off. `AppSwitcherCover` stays on either way.
 *
 * Android: FLAG_SECURE blocks the capture and blanks the recent apps together. iOS: they are two calls.
 */

import { useEffect, useId, useState } from 'react';
import { Platform } from 'react-native';
import { useIsFocused } from 'expo-router';
import * as ScreenCapture from 'expo-screen-capture';
import { usePracticeStore } from './practice-store';

/** The native module does nothing on the web build. */
export const CAN_SHIELD = Platform.OS === 'ios' || Platform.OS === 'android';

/** The parts of the app showing a sin now: a screen and a sheet over it can both ask, and the last to leave lifts it. */
const holders = new Set<string>();
/** The native calls run one after the other, so a quick leave and return ends as the last one asked. */
let applied: Promise<void> = Promise.resolve();

/** A phone that refuses the call keeps the app working (the cover in the app switcher is still there). */
const ignoreFailure = () => undefined;

async function blockCapture(): Promise<void> {
  await ScreenCapture.preventScreenCaptureAsync().catch(ignoreFailure);
  if (Platform.OS === 'ios') await ScreenCapture.enableAppSwitcherProtectionAsync().catch(ignoreFailure);
}

async function allowCapture(): Promise<void> {
  await ScreenCapture.allowScreenCaptureAsync().catch(ignoreFailure);
  if (Platform.OS === 'ios') await ScreenCapture.disableAppSwitcherProtectionAsync().catch(ignoreFailure);
}

/** Resolves once the block is in place (or the phone refused it). */
export function holdShield(id: string): Promise<void> {
  const isFirst = holders.size === 0;
  holders.add(id);
  if (isFirst) applied = applied.then(blockCapture);
  return applied;
}

export function releaseShield(id: string): Promise<void> {
  if (holders.delete(id) && holders.size === 0) applied = applied.then(allowCapture);
  return applied;
}

/**
 * Blocks capture while `showsSins` is true and the screen is in front. Returns false only while the block is being put in
 * place: Android copies it to a sheet's window when the sheet opens and never after, so a sheet that can show a sin
 * waits for it.
 */
export function useSinScreenShield(showsSins: boolean): boolean {
  const id = useId();
  const isFocused = useIsFocused();
  const isCaptureAllowed = usePracticeStore((s) => s.prefs.sinScreenCapture);
  const isNeeded = CAN_SHIELD && showsSins && isFocused && !isCaptureAllowed;
  const [isInPlace, setIsInPlace] = useState(false);

  useEffect(() => {
    if (!isNeeded) return;
    let mounted = true;
    void holdShield(id).then(() => {
      if (mounted) setIsInPlace(true);
    });
    return () => {
      mounted = false;
      setIsInPlace(false);
      void releaseShield(id);
    };
  }, [isNeeded, id]);

  return !isNeeded || isInPlace;
}
