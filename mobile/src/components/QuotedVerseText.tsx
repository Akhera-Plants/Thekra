/**
 * A hadith's text with the verses it quotes between ﴿ ﴾ in the Quran face (the website's `QuotedVerseText`). Goes
 * inside a reading `Text`, whose line height it keeps; a verse part takes the app's verse face and size.
 */

import React from 'react';
import { Text as RNText } from 'react-native';
import { splitQuotedVerses } from '@thekra/practice-core';
import { useTheme } from '@/theme';
import { textStyle } from '@/ui';

interface QuotedVerseTextProps {
  text: string;
  /** The verse wordings the API found in the text (`QuoteDto.quotedVerses`). */
  quotedVerses?: readonly string[];
}

export function QuotedVerseText({ text, quotedVerses }: QuotedVerseTextProps) {
  const theme = useTheme();
  const { fontFamily, fontSize } = textStyle(theme, 'quran');
  let offset = 0;
  return (
    <>
      {splitQuotedVerses(text, quotedVerses).map((part) => {
        const key = offset;
        offset += part.text.length;
        return part.verse ? (
          <RNText key={key} style={{ fontFamily, fontSize }}>
            ﴿{part.text}﴾
          </RNText>
        ) : (
          <React.Fragment key={key}>{part.text}</React.Fragment>
        );
      })}
    </>
  );
}
