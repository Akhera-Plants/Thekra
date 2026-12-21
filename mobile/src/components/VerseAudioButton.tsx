/**
 * «استمع» on a verse card (owner round 5, F-03 a): plays the ayah's recitation (src/lib/audio/recitation.ts), shows
 * pause while it plays, and stops when the screen loses focus or the card goes away. One recitation at a time in the
 * whole app. Verses only; hadith have no audio. A 48×48 target named for screen readers.
 */

import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CircleAlert, Pause, Play } from 'lucide-react-native';
import { RECITERS, chosenReciter, reciterOf, setReciter, type Reciter } from '@thekra/practice-core';
import { RECITATION, ayahAudioUrl, recitationKey, stopRecitation, toggleRecitation, useRecitation } from '@/lib/audio/recitation';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { QuoteType } from '@/lib/types/enums';
import type { QuoteDto } from '@/lib/types/api';
import { radius, space, useTheme } from '@/theme';
import { BottomSheet, CheckRow, Icon, Text, toast } from '@/ui';

/** The ayah every reciter is previewed with (al-Fatiha 1:2), read from the reciter's own files. */
const PREVIEW_AYAH = { surah: 1, ayah: 2 } as const;
const PREVIEW_ROW = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xs };
const PREVIEW_LIST = { gap: space.sm };
const PREVIEW_PICK = { flex: 1, minWidth: 0 };
const LINE_ROW = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, columnGap: space.sm };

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
 * The reciters (practice-core `RECITERS`, synced with the settings record) in a bottom sheet, each with a one-ayah
 * preview: the settings' «القارئ» and the verse card's «تغيير». Choosing saves at once with a toast.
 */
export function ReciterSheet({ visible, onClose, onChosen }: { visible: boolean; onClose: () => void; onChosen: (reciter: Reciter) => void }) {
  const { t, i18n } = useTranslation();
  const english = i18n.language === 'en';
  const reciter = usePracticeStore((s) => chosenReciter(s.store));
  const setStore = usePracticeStore((s) => s.setStore);

  function choose(next: Reciter) {
    if (next.key !== reciter.key) {
      setStore((s) => setReciter(s, next.key));
      toast(t('settings.reciter.saved'));
    }
    onChosen(next);
  }

  return (
    <BottomSheet visible={visible} title={t('settings.reciter.title')} onClose={onClose}>
      <Text variant="small" tone="muted">
        {t('settings.reciter.lead')}
      </Text>
      <View style={PREVIEW_LIST} accessibilityRole="radiogroup">
        {RECITERS.map((r) => (
          <View key={r.key} style={PREVIEW_ROW}>
            <View style={PREVIEW_PICK}>
              <CheckRow radio title={english ? r.en : r.ar} checked={r.key === reciter.key} onPress={() => choose(r)} />
            </View>
            <VerseAudioButton surah={PREVIEW_AYAH.surah} ayah={PREVIEW_AYAH.ayah} previewReciter={r.key} />
          </View>
        ))}
      </View>
    </BottomSheet>
  );
}

/**
 * The reciter's name, quiet under a verse card's head once that verse is played (beta notes, 2026-12), with «تغيير»
 * beside it: the reciters open in a sheet right there, and the one chosen recites this verse. It stays after a short
 * verse ends, so there is time to change; it leaves when another verse plays. Nothing before the first play (the line
 * stays while the sheet is open: a preview in it takes the player).
 */
export function VerseReciterLine({ surah, ayah }: { surah: number; ayah: number }) {
  const { t, i18n } = useTranslation();
  const key = recitationKey(surah, ayah);
  const reciter = usePracticeStore((s) => chosenReciter(s.store));
  const isLastPlayed = useRecitation((s) => s.last === key);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const handleChosen = useCallback(
    (chosen: Reciter) => {
      setOpen(false);
      // The same reciter and no preview since: this verse is already in that voice.
      if (chosen.key === reciter.key && useRecitation.getState().last === key) return;
      stopRecitation();
      toggleRecitation(surah, ayah);
    },
    [key, reciter.key, surah, ayah],
  );
  if (!isLastPlayed && !open) return null;
  return (
    <View style={LINE_ROW}>
      <Text variant="caption" tone="muted">
        {t('audio.reciting', { reciter: i18n.language === 'en' ? reciter.en : reciter.ar })}
      </Text>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t('audio.changeLabel')} hitSlop={14}>
        <Text variant="caption" tone="link" weight="semibold">
          {t('audio.change')}
        </Text>
      </Pressable>
      <ReciterSheet visible={open} onClose={close} onChosen={handleChosen} />
    </View>
  );
}

/**
 * A verse shown outside its card («ورد اليوم»'s lines, a story's sheet, «مما ورد في هذا العمل»): its listen button and,
 * once it plays, the reciter with «تغيير» beside it (round 8, V1). Nothing for a hadith or any other text.
 */
export function VerseRecitation({ quote }: { quote: QuoteDto }) {
  const surah = quote.type === QuoteType.QURAN_VERSE ? quote.quran?.surahNumber : null;
  const ayah = quote.quran?.ayahNumber;
  if (!surah || !ayah) return null;
  return (
    <View style={LINE_ROW}>
      <VerseAudioButton surah={surah} ayah={ayah} />
      <VerseReciterLine surah={surah} ayah={ayah} />
    </View>
  );
}
