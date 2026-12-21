/**
 * Rows of the global search (app/search.tsx): a text with the matched letters marked, a topic, a group heading and
 * its «عرض الكل», and the loading skeleton. Hairline rows, as the topic lists; no cards.
 */

import React, { memo, useCallback } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { verseSourceLine } from '@/lib/quote-text';
import { searchTopicHref, snippetRuns, type SearchGroup } from '@thekra/practice-core';
import { QuoteType } from '@/lib/types/enums';
import type { SearchTextHit, SearchTopicHit, SearchType } from '@/lib/types/api';
import { space, useStyles, useTheme, type Theme } from '@/theme';
import { ForwardChevron, Skeleton, Text, TextLink } from '@/ui';

const SKELETON_ROWS = ['a', 'b', 'c', 'd', 'e'];

const makeStyles = (t: Theme) => ({
  row: {
    paddingVertical: space.md,
    gap: space.xs,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  topicRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
  topicText: { flex: 1, gap: 2 },
  marked: { color: t.colors.primary, backgroundColor: t.colors.accent },
  heading: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: space.sm,
    paddingTop: space.xl,
    paddingBottom: space.xs,
  },
  more: { paddingVertical: space.sm, alignItems: 'flex-start' as const },
  pressed: { opacity: 0.7 },
});

function sourceLine(hit: SearchTextHit, arabicUI: boolean, atharLabel: string): string | null {
  if (hit.type === QuoteType.QURAN_VERSE) return verseSourceLine(hit.quran, arabicUI);
  const book = arabicUI ? hit.sourceNameAr ?? hit.sourceName : hit.sourceName || hit.sourceNameAr;
  if (hit.isAthar) return [atharLabel, hit.atharSpeakerAr].filter(Boolean).join(': ') || null;
  return [book, hit.reference?.trim()].filter(Boolean).join('، ') || null;
}

export const SearchTextRow = memo(function SearchTextRow({ hit }: { hit: SearchTextHit }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles(makeStyles);
  const isQuran = hit.type === QuoteType.QURAN_VERSE;
  const { snippet } = hit;
  const source = sourceLine(hit, i18n.language !== 'en', t('search.athar'));
  const handlePress = useCallback(() => router.push(`/quotes/${hit.id}`), [hit.id]);
  const runs = snippetRuns(snippet.text, snippet.highlights);
  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="link"
      accessibilityLabel={source ? `${snippet.text}. ${source}` : snippet.text}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Text variant={isQuran ? 'quran' : 'reading'} numberOfLines={5}>
        {snippet.clippedStart ? '… ' : ''}
        {runs.map((run) => (
          <Text key={run.start} variant={isQuran ? 'quran' : 'reading'} style={run.marked ? styles.marked : undefined}>
            {run.text}
          </Text>
        ))}
        {snippet.clippedEnd ? ' …' : ''}
      </Text>
      {source ? (
        <Text variant="caption" tone="muted">
          {source}
        </Text>
      ) : null}
    </Pressable>
  );
});

export const SearchTopicRow = memo(function SearchTopicRow({ hit }: { hit: SearchTopicHit }) {
  const { t } = useTranslation();
  const { english } = useTheme();
  const styles = useStyles(makeStyles);
  const title = english ? hit.titleEn || hit.titleAr : hit.titleAr;
  const context = english ? hit.contextEn || hit.contextAr : hit.contextAr;
  const meta = [t(`search.kinds.${hit.kind}`), context].filter(Boolean).join(' · ');
  const handlePress = useCallback(() => router.push(searchTopicHref(hit.route) as never), [hit]);
  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="link"
      accessibilityLabel={`${title}. ${meta}`}
      style={({ pressed }) => [styles.row, styles.topicRow, pressed && styles.pressed]}
    >
      <View style={styles.topicText}>
        <Text variant="body" weight="medium" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <ForwardChevron size={18} tone="muted" />
    </Pressable>
  );
});

const GROUP_LABEL: Record<SearchGroup, string> = {
  goodDeeds: 'search.chips.goodDeeds',
  sins: 'search.chips.sins',
  topics: 'search.chips.topics',
  texts: 'search.chips.texts',
};

export function SearchHeadingRow({ group, count }: { group: SearchGroup; count: number }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.heading}>
      <Text variant="heading" accessibilityRole="header">
        {t(GROUP_LABEL[group])}
      </Text>
      <Text variant="caption" tone="muted">
        {String(count)}
      </Text>
    </View>
  );
}

export function SearchMoreRow({ type, count, onOpen }: { type: SearchType; count: number; onOpen: (type: SearchType) => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const handlePress = useCallback(() => onOpen(type), [onOpen, type]);
  return (
    <View style={styles.more}>
      <TextLink label={t('search.more', { count })} onPress={handlePress} />
    </View>
  );
}

export function SearchRowsSkeleton() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View accessibilityLabel={t('common.loading')}>
      {SKELETON_ROWS.map((key) => (
        <View key={key} style={styles.row}>
          <Skeleton width="92%" height={16} />
          <Skeleton width="70%" height={16} />
          <Skeleton width={90} height={12} />
        </View>
      ))}
    </View>
  );
}
