/**
 * «استمع» on a verse card (owner round 5, F-03 a): plays the ayah's recitation (src/lib/audio/recitation.ts), shows
 * pause while it plays, and stops when the screen loses focus or the card goes away. One recitation at a time in the
 * whole app. Verses only; hadith have no audio. A 48×48 target named for screen readers. On a card, a long press opens
 * the reciters right under it (owner round 8, Q6: a long press is for options only).
 */

import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CircleAlert, Pause, Play } from 'lucide-react-native';
import { chosenReciter, recitersChosenFirst, reciterOf, setReciter, type Reciter } from '@thekra/practice-core';
import { RECITATION, ayahAudioUrl, isVerseKey, recitationKey, stopRecitation, toggleRecitation, useRecitation } from '@/lib/audio/recitation';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { QuoteType } from '@/lib/types/enums';
import type { QuoteDto } from '@/lib/types/api';
import { radius, space, useTheme } from '@/theme';
import { BottomSheet, Button, CheckRow, Icon, Popover, Text, ignoreLongPress, toast } from '@/ui';

interface VerseRef {
  surah: number;
  ayah: number;
}

/** The ayah every reciter is previewed with where no verse is at hand (the settings): al-Fatiha 1:2. */
const PREVIEW_AYAH: VerseRef = { surah: 1, ayah: 2 };
const PREVIEW_ROW = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xs };
const PREVIEW_LIST = { gap: space.sm };
const PREVIEW_PICK = { flex: 1, minWidth: 0 };
const VERSE_ROW = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm };
/** Under this width the two buttons take their own line, so the listen button keeps its place when the second appears. */
const NARROW_WIDTH = 360;
const POPOVER_BODY = { gap: space.sm };

export function VerseAudioButton({
  surah,
  ayah,
  previewReciter,
  reciterOnLongPress,
}: {
  surah: number;
  ayah: number;
  previewReciter?: string;
  /** A long press opens the reciters under the button; the one chosen recites this verse (the text cards). */
  reciterOnLongPress?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const key = recitationKey(surah, ayah, previewReciter);
  const chosen = usePracticeStore((s) => chosenReciter(s.store));
  const state = useRecitation((s) => (s.key === key ? s.state : 'idle'));
  const button = useRef<View>(null);
  const [isChoosing, setIsChoosing] = useState(false);
  const handleOpenReciters = useCallback(() => setIsChoosing(true), []);
  const handleCloseReciters = useCallback(() => setIsChoosing(false), []);
  const handleChosen = useCallback(
    (next: Reciter) => {
      setIsChoosing(false);
      playIn(next, chosen, surah, ayah);
    },
    [chosen, surah, ayah],
  );
  // Leaving the screen (or unmounting the card) stops this verse.
  useFocusEffect(useCallback(() => () => stopRecitation(key), [key]));
  if (!RECITATION.enabled || !ayahAudioUrl(surah, ayah)) return null;
  const who = previewReciter ? reciterOf(previewReciter) : chosen;
  const reciter = i18n.language === 'en' ? who.en : who.ar;
  const active = state === 'playing' || state === 'loading';
  const label = active ? t('audio.pause') : state === 'error' ? t('audio.error') : t('audio.play', { reciter });
  const control = (
    <Pressable
      ref={button}
      onPress={() => toggleRecitation(surah, ayah, previewReciter)}
      onLongPress={reciterOnLongPress ? handleOpenReciters : ignoreLongPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityActions={reciterOnLongPress ? [{ name: 'longpress', label: t('audio.change') }] : undefined}
      onAccessibilityAction={reciterOnLongPress ? handleOpenReciters : undefined}
      accessibilityState={{ busy: state === 'loading', selected: active }}
      android_ripple={{ color: colors.accent, borderless: true, radius: 24 }}
      style={({ pressed }) => [
        {
          width: 48,
          height: 48,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          // Ringed like the IconButtons beside it on the card (owner: every button is bordered; round 9 ت-15).
          borderWidth: 1,
          borderColor: colors.controlBorder,
          backgroundColor: colors.card,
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
  if (!reciterOnLongPress) return control;
  return (
    <>
      {control}
      <Popover visible={isChoosing} anchor={button} label={t('settings.reciter.title')} onClose={handleCloseReciters}>
        <View style={POPOVER_BODY}>
          <Text variant="label">{t('settings.reciter.title')}</Text>
          <ReciterChoices verse={{ surah, ayah }} onChosen={handleChosen} />
        </View>
      </Popover>
    </>
  );
}

/**
 * After a reciter is chosen for a verse: that verse plays in the new voice, unless it is the same reciter and this
 * verse was the last played (no preview since), so it already is in that voice.
 */
function playIn(next: Reciter, current: Reciter, surah: number, ayah: number) {
  if (next.key === current.key && useRecitation.getState().last === recitationKey(surah, ayah)) return;
  stopRecitation();
  toggleRecitation(surah, ayah);
}

/**
 * The reciters (synced with the settings record), the chosen one first, each with a preview: the card's own verse
 * (`verse`), or al-Fatiha 1:2 in the settings. Choosing saves at once with a toast.
 */
function ReciterChoices({ verse = PREVIEW_AYAH, onChosen }: { verse?: VerseRef; onChosen: (reciter: Reciter) => void }) {
  const { t, i18n } = useTranslation();
  const english = i18n.language === 'en';
  const reciter = usePracticeStore((s) => chosenReciter(s.store));
  const setStore = usePracticeStore((s) => s.setStore);
  // Ordered once, when the list opens: choosing another moves the mark, not the rows under the finger.
  const [reciters] = useState(() => recitersChosenFirst(reciter.key));

  function choose(next: Reciter) {
    if (next.key !== reciter.key) {
      setStore((s) => setReciter(s, next.key));
      toast(t('settings.reciter.saved'));
    }
    onChosen(next);
  }

  return (
    <>
      <Text variant="small" tone="muted">
        {t('settings.reciter.lead')}
      </Text>
      <View style={PREVIEW_LIST} accessibilityRole="radiogroup">
        {reciters.map((r) => (
          <View key={r.key} style={PREVIEW_ROW}>
            <View style={PREVIEW_PICK}>
              <CheckRow radio title={english ? r.en : r.ar} checked={r.key === reciter.key} onPress={() => choose(r)} />
            </View>
            <VerseAudioButton surah={verse.surah} ayah={verse.ayah} previewReciter={r.key} />
          </View>
        ))}
      </View>
    </>
  );
}

/** The reciters in a bottom sheet (`ReciterChoices`): the settings' «القارئ» and the verse card's «تغيير القارئ». */
export function ReciterSheet({ visible, verse, onClose, onChosen }: { visible: boolean; verse?: VerseRef; onClose: () => void; onChosen: (reciter: Reciter) => void }) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={visible} title={t('settings.reciter.title')} onClose={onClose}>
      <ReciterChoices verse={verse} onChosen={onChosen} />
    </BottomSheet>
  );
}

/**
 * «تغيير القارئ», beside the listen button once this verse is played (owner, 2026-12-22): the reciters open in a sheet
 * right there, and the one chosen recites this verse. It stays after a short verse ends, so there is time to change; it
 * leaves when another verse plays.
 */
function ChangeReciterButton({ surah, ayah }: VerseRef) {
  const { t } = useTranslation();
  const reciter = usePracticeStore((s) => chosenReciter(s.store));
  const isLastPlayed = useRecitation((s) => isVerseKey(s.last, surah, ayah));
  const [open, setOpen] = useState(false);
  const handleOpen = useCallback(() => setOpen(true), []);
  const handleClose = useCallback(() => setOpen(false), []);
  const handleChosen = useCallback(
    (chosen: Reciter) => {
      setOpen(false);
      playIn(chosen, reciter, surah, ayah);
    },
    [reciter, surah, ayah],
  );
  if (!isLastPlayed && !open) return null;
  return (
    <>
      <Button label={t('audio.change')} size="sm" variant="outline" onPress={handleOpen} />
      <ReciterSheet visible={open} verse={{ surah, ayah }} onClose={handleClose} onChosen={handleChosen} />
    </>
  );
}

/**
 * A verse's listen button and, once it plays, «تغيير القارئ» right beside it: on the verse card, the verse page, «ورد
 * اليوم»'s lines, a story's sheet and «مما ورد في هذا العمل». Nothing for a hadith or any other text.
 */
export function VerseRecitation({ quote, reciterOnLongPress }: { quote: QuoteDto; reciterOnLongPress?: boolean }) {
  const isNarrow = useWindowDimensions().width < NARROW_WIDTH;
  const surah = quote.type === QuoteType.QURAN_VERSE ? quote.quran?.surahNumber : null;
  const ayah = quote.quran?.ayahNumber;
  if (!surah || !ayah) return null;
  return (
    <View style={[VERSE_ROW, isNarrow && { flexBasis: '100%' }]}>
      <VerseAudioButton surah={surah} ayah={ayah} reciterOnLongPress={reciterOnLongPress} />
      <ChangeReciterButton surah={surah} ayah={ayah} />
    </View>
  );
}
