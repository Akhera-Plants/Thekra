/**
 * What the «حديث نبوي» pill of a weak hadith opens (owner, 2026-12-22; the website's `WeakHadithNote`): where we mention
 * such a hadith, then the scholars' method in their own words. Arabic only: there is no English wording from a source,
 * so the English app shows the first line alone.
 */

import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { WEAK_HADITH_METHOD } from '@thekra/practice-core';
import { space, useStyles } from '@/theme';
import { Text } from '@/ui/Text';

const makeStyles = () => ({
  note: { gap: space.md },
  method: { gap: 2 },
});

export function WeakHadithNote() {
  const { t, i18n } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.note}>
      <Text variant="caption" weight="medium">
        {t('quoteCard.weakNote.lead')}
      </Text>
      {i18n.language !== 'en'
        ? WEAK_HADITH_METHOD.map(({ text, citation }) => (
            <View key={citation} style={styles.method}>
              <Text variant="caption">{text}</Text>
              <Text variant="caption" tone="muted">
                {citation}
              </Text>
            </View>
          ))
        : null}
    </View>
  );
}
