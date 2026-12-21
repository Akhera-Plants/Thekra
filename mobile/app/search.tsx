/**
 * Global search (owner, 2026-12-20): opened full screen from the home header's search button, or from a topic list
 * with nothing found (`?q=`). The field searches as the user types (debounced, older requests cancelled); the chips
 * filter all / texts / good deeds / sins / topics with the API's counts; the texts load page by page on scroll.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, FlatList, ScrollView, View, type ListRenderItem, type TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Search, SearchX, WifiOff, X } from 'lucide-react-native';
import { SearchHeadingRow, SearchMoreRow, SearchRowsSkeleton, SearchTextRow, SearchTopicRow } from '@/components/search/SearchRows';
import { useGlobalSearch } from '@/lib/api/search';
import { useIsOffline } from '@/lib/query-client';
import { buildSearchRows } from '@thekra/practice-core';
import type { SearchCounts, SearchListRow, SearchType } from '@/lib/types/api';
import { space, useStyles, useTheme, type Theme } from '@/theme';
import { Chip, EmptyState, ErrorState, Field, IconButton, Notice, Screen } from '@/ui';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

const CHIPS: ReadonlyArray<{ type: SearchType; label: string; count: keyof SearchCounts | null }> = [
  { type: 'all', label: 'search.chips.all', count: null },
  { type: 'texts', label: 'search.chips.texts', count: 'texts' },
  { type: 'good-deeds', label: 'search.chips.goodDeeds', count: 'goodDeeds' },
  { type: 'sins', label: 'search.chips.sins', count: 'sins' },
  { type: 'topics', label: 'search.chips.topics', count: 'topics' },
];

const makeStyles = (t: Theme) => ({
  frame: { flex: 1 },
  bar: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, paddingTop: space.sm },
  field: { flex: 1 },
  chips: { flexDirection: 'row' as const, gap: space.sm, paddingVertical: space.md },
  chipScroll: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  list: { paddingBottom: space['4xl'], flexGrow: 1 },
  footer: { paddingVertical: space.xl },
  notice: { paddingTop: space.md },
});

const keyExtractor = (row: SearchListRow) => row.key;
const totalOf = (counts: SearchCounts) => counts.texts + counts.goodDeeds + counts.sins + counts.topics;

export default function SearchScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const isOffline = useIsOffline();
  const params = useLocalSearchParams<{ q?: string }>();
  const inputRef = useRef<TextInput>(null);
  const [text, setText] = useState(params.q ?? '');
  const [type, setType] = useState<SearchType>('all');
  const search = useGlobalSearch(text, type);
  const { data, isPending, isError, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } = search;

  const hasQuery = text.trim().length > 0;
  const firstMeta = data?.pages[0]?.meta;
  const counts = firstMeta?.counts ?? null;
  const rows = useMemo(() => (hasQuery && data ? buildSearchRows(data.pages, type) : []), [data, hasQuery, type]);
  const isFirstLoad = hasQuery && (search.isDebouncing || isPending) && rows.length === 0;

  // A screen reader hears how many results a new query found (the list itself is not announced).
  const announcedTotal = counts ? totalOf(counts) : null;
  useEffect(() => {
    if (announcedTotal !== null) AccessibilityInfo.announceForAccessibility(t('search.status', { count: announcedTotal }));
  }, [announcedTotal, firstMeta?.query, t]);

  const handleClear = useCallback(() => {
    setText('');
    setType('all');
    inputRef.current?.focus();
  }, []);
  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);
  const handleRetry = useCallback(() => void refetch(), [refetch]);
  const handleClose = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);

  const renderItem = useCallback<ListRenderItem<SearchListRow>>(
    ({ item }) => {
      if (item.kind === 'text') return <SearchTextRow hit={item.hit} />;
      if (item.kind === 'topic') return <SearchTopicRow hit={item.hit} />;
      if (item.kind === 'heading') return <SearchHeadingRow group={item.group} count={item.count} />;
      return <SearchMoreRow type={item.type} count={item.count} onOpen={setType} />;
    },
    [],
  );

  const otherChip = counts && type !== 'all' ? CHIPS.find((chip) => chip.count && chip.type !== type && counts[chip.count] > 0) : undefined;
  const handleOpenOther = useCallback(() => otherChip && setType(otherChip.type), [otherChip]);
  const emptyHint =
    otherChip?.count && counts
      ? t('search.noResultsInChip', { query: text.trim(), chip: t(otherChip.label), count: counts[otherChip.count] })
      : t('search.noResultsHint');

  const empty = !hasQuery ? (
    <EmptyState icon={Search} message={t('search.idleTitle')} hint={t('search.idleHint')} />
  ) : isFirstLoad ? (
    <SearchRowsSkeleton />
  ) : isError ? (
    <ErrorState message={t('errors.network')} onRetry={handleRetry} />
  ) : otherChip ? (
    <EmptyState icon={SearchX} message={t('search.noResults', { query: text.trim() })} hint={emptyHint} actionLabel={t(otherChip.label)} onAction={handleOpenOther} />
  ) : (
    <EmptyState icon={SearchX} message={t('search.noResults', { query: text.trim() })} hint={emptyHint} actionLabel={t('search.clear')} onAction={handleClear} />
  );

  const footer = isFetchingNextPage ? (
    <View style={styles.footer} accessibilityLabel={t('search.loadingMore')}>
      <ActivityIndicator color={colors.primary} />
    </View>
  ) : null;

  return (
    <Screen edges={['top', 'bottom']} scroll={false} keyboard contentStyle={styles.frame}>
      <View style={styles.bar}>
        <Field
          ref={inputRef}
          value={text}
          onChangeText={setText}
          placeholder={t('search.placeholder')}
          accessibilityLabel={t('search.open')}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          onClear={handleClear}
          clearLabel={t('search.clear')}
          maxLength={100}
          containerStyle={styles.field}
        />
        <IconButton icon={X} label={t('common.close')} tone="default" onPress={handleClose} />
      </View>
      {hasQuery ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
          contentContainerStyle={styles.chips}
          keyboardShouldPersistTaps="handled"
          accessibilityLabel={t('search.filters')}
        >
          {CHIPS.map((chip) => (
            <Chip
              key={chip.type}
              label={t(chip.label)}
              count={counts ? (chip.count ? counts[chip.count] : totalOf(counts)) : undefined}
              selected={type === chip.type}
              onPress={() => setType(chip.type)}
            />
          ))}
        </ScrollView>
      ) : null}
      {isOffline ? (
        <View style={styles.notice}>
          <Notice icon={WifiOff}>{t('common.offlineBanner')}</Notice>
        </View>
      ) : null}
      {hasQuery && firstMeta && !firstMeta.textsSearched && (type === 'all' || type === 'texts') ? (
        <View style={styles.notice}>
          <Notice>{t('search.oneLetter')}</Notice>
        </View>
      ) : null}
      <FlatList
        data={rows}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.6}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        initialNumToRender={12}
        windowSize={11}
      />
    </Screen>
  );
}

