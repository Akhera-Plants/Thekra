/**
 * What the «أثر» pill of a quote card opens (beta notes, 2026-12; the website's `AtharNote`): what an athar is, in
 * the words of a book on the science of hadith, then whose saying this one is. Athar carry no grade in our data, so none
 * is shown.
 */

import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { atharSpeakerGenitive } from '@thekra/practice-core';
import type { QuoteDto } from '@/lib/types/api';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Text } from '@/ui/Text';

/**
 * Quoted exactly, never reworded (project rule: no definition of a Sharia term in our own words). It is the second of
 * the two senses the book gives, the one this app uses for an athar (a saying of a Companion or a Successor). Checked
 * against the scan of the Maktabat al-Ma'arif printing: https://aljam3.com/ar/3359/8191/18. Arabic only: there is no
 * English wording from a source, so the English app shows none. Same text as the website's `AtharNote`.
 */
const ATHAR_DEFINITION = {
  text: 'ما أُضيف إلى الصحابة والتابعين من أقوال أو أفعال',
  citation: 'محمود الطحان، تيسير مصطلح الحديث، ص 18، وهو أحد قولين ذكرهما في تعريفه',
} as const;

type AtharFields = Pick<QuoteDto, 'isAthar' | 'atharSpeakerAr' | 'atharAttributionKind'>;

const makeStyles = (t: Theme) => ({
  note: {
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.muted,
  },
  definition: { gap: 2 },
});

/** True when the pill has something to open: the definition (Arabic) or the speaker. */
export function hasAtharNote(quote: AtharFields, arabicUI: boolean): boolean {
  return Boolean(quote.isAthar) && (arabicUI || Boolean(quote.atharSpeakerAr?.trim()));
}

export function AtharNote({ quote }: { quote: AtharFields }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles(makeStyles);
  const arabicUI = i18n.language !== 'en';
  const speaker = quote.atharSpeakerAr?.trim() || null;
  return (
    <View style={styles.note}>
      {arabicUI ? (
        <View style={styles.definition}>
          <Text variant="caption" weight="medium">
            {t('quoteCard.atharNote.title')}
          </Text>
          <Text variant="caption">{`«${ATHAR_DEFINITION.text}»`}</Text>
          <Text variant="caption" tone="muted">
            {ATHAR_DEFINITION.citation}
          </Text>
        </View>
      ) : null}
      {speaker ? (
        <Text variant="caption">
          {quote.atharAttributionKind === 'NARRATED'
            ? t('quoteCard.atharNote.narrated', { speaker })
            : t('quoteCard.atharNote.said', { speaker: arabicUI ? atharSpeakerGenitive(speaker) : speaker })}
        </Text>
      ) : null}
    </View>
  );
}
