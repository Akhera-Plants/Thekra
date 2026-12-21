/**
 * The calm sign-in reminder at the top of «عاداتي» (owner 2026-12-11). The app is local-first: a guest keeps habits, prayers and periodic acts on this device. When a guest has such data (anything a
 * first sign-in would upload, practice-core `localChanges`), this card says it lives on this device only, at most once
 * every `SIGN_IN_REMINDER_DAYS` days (device pref `signInReminderAt`, stamped when it shows). «سجّل الدخول» opens the
 * sign-in and comes back here; «لاحقًا» closes it until it is due again. After the sign-in the account sync adopts the
 * device data (sync-runner.ts `ensureAccount`: a guest copy is pushed once). Never for a copy linked to an account: that
 * one is not a guest's and is not shown without its sign-in (`usePracticeAccess`).
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { countChanges, localChanges } from '@thekra/practice-core';
import { openSignIn, usePracticeAccess } from '@/lib/auth/require-sign-in';
import { signInReminderDue } from '@/lib/practice/prefs';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useAuthStore } from '@/lib/stores/auth-store';
import { space, useStyles, type Theme } from '@/theme';
import { ButtonPair, Card, Text, TextLink } from '@/ui';

const makeStyles = (_t: Theme) => ({
  card: { gap: space.md },
  line: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
  lineText: { flex: 1 },
});

/** Whether the card is on screen now, so «فرائضي» does not repeat its words in its own line below. */
const useCardShown = create<{ shown: boolean }>(() => ({ shown: false }));

function useIsGuest(): boolean {
  const isSignedOut = useAuthStore((s) => s.user === null && !s.isLoading);
  return usePracticeAccess() === 'open' && isSignedOut;
}

const signIn = () => openSignIn('/habits', 'sync');

export function GuestSignInReminder() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const isGuest = useIsGuest();
  const store = usePracticeStore((s) => s.store);
  const lastShownAt = usePracticeStore((s) => s.prefs.signInReminderAt);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  const hasLocalData = useMemo(() => countChanges(localChanges(store)) > 0, [store]);
  // Decided once per visit, so stamping the time does not hide the card it has just shown.
  const [isDue] = useState(() => signInReminderDue(lastShownAt, new Date()));
  const [isDismissed, setIsDismissed] = useState(false);
  const isVisible = isGuest && hasLocalData && isDue && !isDismissed;
  const handleLater = useCallback(() => setIsDismissed(true), []);

  useEffect(() => {
    if (isVisible) setPrefs((p) => ({ ...p, signInReminderAt: new Date().toISOString() }));
  }, [isVisible, setPrefs]);

  useEffect(() => {
    useCardShown.setState({ shown: isVisible });
    return () => useCardShown.setState({ shown: false });
  }, [isVisible]);

  if (!isVisible) return null;
  return (
    <Card tone="muted" style={styles.card}>
      <Text variant="body">{t('homeLayout.signInReminder')}</Text>
      <ButtonPair
        primary={{ label: t('auth.signInNow'), variant: 'outline', onPress: signIn }}
        secondary={{ label: t('auth.later'), variant: 'ghost', onPress: handleLater }}
      />
    </Card>
  );
}

/**
 * «فرائضي» for a guest (owner round 8, R7): one line that what the tab holds is on this device and signing in syncs it.
 * Hidden while the card above says the same.
 */
export function GuestPrayersLine() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const isGuest = useIsGuest();
  const cardShown = useCardShown((s) => s.shown);
  if (!isGuest || cardShown) return null;
  return (
    <View style={styles.line}>
      <Text variant="small" tone="muted" style={styles.lineText}>
        {t('homeLayout.fard.guestLine')}
      </Text>
      <TextLink label={t('auth.signInNow')} onPress={signIn} />
    </View>
  );
}
