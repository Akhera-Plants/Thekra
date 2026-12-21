/**
 * «نصّ في فضل العمل»: under a habit just ticked, one line «مما ورد في هذا العمل» from the habit's own reviewed texts (its
 * evidence ids in deed-schedules.yaml; one a day among those with a source, practice-core `rewardQuoteId`). A short
 * text shows whole; a long one is never cut: its source and «اقرأه» open it in a sheet. Nothing while the habit has no ids or the text cannot be
 * read. It opens over 260 ms; with «تقليل الحركة» it only fades in.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { rewardQuoteId, type LocalDate } from '@thekra/practice-core';
import { useEvidence } from '@/lib/api/practice';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { QuoteTextBlock, quoteSourceLine } from '@/components/practice/hub/KnowledgeCards';
import { radius, space, useStyles, type Theme } from '@/theme';
import { BottomSheet, Button, Text } from '@/ui';
import { useReduceMotion } from './use-reduce-motion';

/** Longer texts open in a sheet instead of filling the list. */
const INLINE_MAX_CHARS = 90;
const OPEN_MS = 260;
const FADE_MS = 120;

const makeStyles = (t: Theme) => ({
  box: { gap: space.xs, marginTop: space.xs, padding: space.md, borderRadius: radius.card, backgroundColor: t.colors.muted },
  where: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: space.xs },
});

export function FruitLine({ evidenceIds, date }: { evidenceIds: readonly string[]; date: LocalDate }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const styles = useStyles(makeStyles);
  const reduced = useReduceMotion();
  const [isOpen, setIsOpen] = useState(false);
  const evidence = useEvidence(evidenceIds, locale);
  const withSource = evidenceIds.filter((qid) => {
    const q = evidence.data?.get(qid);
    return q !== undefined && quoteSourceLine(q, locale) !== '';
  });
  const id = rewardQuoteId(withSource, date);
  const quote = id ? evidence.data?.get(id) : undefined;
  const reveal = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!quote) return;
    reveal.setValue(0);
    Animated.timing(reveal, { toValue: 1, duration: reduced ? FADE_MS : OPEN_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [quote, reduced, reveal]);

  if (!quote) return null;
  const isShort = quote.textAr.length <= INLINE_MAX_CHARS;
  const source = quoteSourceLine(quote, locale);
  const lift = reduced ? 0 : reveal.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] });
  return (
    <Animated.View style={{ opacity: reveal, transform: [{ translateY: lift }] }} accessibilityLiveRegion="polite">
      <View style={styles.box}>
        <Text variant="caption" weight="medium" tone="link">
          {t('logMoment.fruitTitle')}
        </Text>
        {isShort ? (
          <QuoteTextBlock quote={quote} />
        ) : (
          <View style={styles.where}>
            <Text variant="small">{t('logMoment.fruitWhere', { source })}</Text>
            <Button label={t('logMoment.fruitRead')} onPress={() => setIsOpen(true)} variant="ghost" size="sm" />
          </View>
        )}
      </View>
      <BottomSheet visible={isOpen} title={t('logMoment.fruitTitle')} onClose={() => setIsOpen(false)}>
        <QuoteTextBlock quote={quote} />
      </BottomSheet>
    </Animated.View>
  );
}
