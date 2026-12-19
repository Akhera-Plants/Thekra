/**
 * «استمع» on a verse card (owner round 5, F-03 a): plays the ayah's recitation (src/lib/audio/recitation.ts), shows
 * pause while it plays, and stops when the screen loses focus or the card goes away. One recitation at a time in the
 * whole app. Verses only; hadith have no audio. A 48×48 target named for screen readers.
 */

import React, { useCallback } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CircleAlert, Pause, Play } from 'lucide-react-native';
import { chosenReciter, reciterOf } from '@thekra/practice-core';
import { RECITATION, ayahAudioUrl, recitationKey, stopRecitation, toggleRecitation, useRecitation } from '@/lib/audio/recitation';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { radius, useTheme } from '@/theme';
import { Icon, Text, toast } from '@/ui';

export function VerseAudioButton({
  surah,
  ayah,
  previewReciter,
  labelOnLongPress,
}: {
  surah: number;
  ayah: number;
  previewReciter?: string;
  /** A long press shows the label (IconButton `labelOnLongPress`; the text cards' row of icons). */
  labelOnLongPress?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const key = recitationKey(surah, ayah, previewReciter);
  const chosen = usePracticeStore((s) => chosenReciter(s.store));
  const state = useRecitation((s) => (s.key === key ? s.state : 'idle'));
  // Leaving the screen (or unmounting the card) stops this verse.
  useFocusEffect(useCallback(() => () => stopRecitation(key), [key]));
  if (!RECITATION.enabled || !ayahAudioUrl(surah, ayah)) return null;
  const who = previewReciter ? reciterOf(previewReciter) : chosen;
  const reciter = i18n.language === 'en' ? who.en : who.ar;
  const active = state === 'playing' || state === 'loading';
  const label = active ? t('audio.pause') : state === 'error' ? t('audio.error') : t('audio.play', { reciter });
  return (
    <Pressable
      onPress={() => toggleRecitation(surah, ayah, previewReciter)}
      onLongPress={labelOnLongPress ? () => toast({ message: label, tone: 'info' }) : undefined}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: state === 'loading', selected: active }}
      android_ripple={{ color: colors.accent, borderless: true, radius: 24 }}
      style={({ pressed }) => [
        {
          width: 48,
          height: 48,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
        },
        pressed && { backgroundColor: colors.accent },
      ]}
    >
      <View>
        {state === 'loading' ? (
          <ActivityIndicator size="small" color={colors.link} />
        ) : (
          <Icon icon={state === 'playing' ? Pause : state === 'error' ? CircleAlert : Play} size={20} tone={state === 'error' ? 'destructive' : 'link'} />
        )}
      </View>
    </Pressable>
  );
}

/**
 * The reciter's name, quiet under a verse card's head while that verse plays (beta notes, 2026-12): the reciter is
 * chosen in the settings, and the listener should know whose voice it is without going there. Nothing while idle.
 */
export function VerseReciterLine({ surah, ayah }: { surah: number; ayah: number }) {
  const { t, i18n } = useTranslation();
  const key = recitationKey(surah, ayah);
  const reciter = usePracticeStore((s) => chosenReciter(s.store));
  const active = useRecitation((s) => s.key === key && (s.state === 'playing' || s.state === 'loading'));
  if (!active) return null;
  return (
    <Text variant="caption" tone="muted">
      {t('audio.reciting', { reciter: i18n.language === 'en' ? reciter.en : reciter.ar })}
    </Text>
  );
}
