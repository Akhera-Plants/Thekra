/**
 * شعب الإيمان: the website's branches catalogue (branches/page.tsx through TopicCatalog, `.topic-item` rows with the
 * open book) as a full-screen searchable list, like the sin and good-deed pickers. The 77 branches in their order;
 * the search folds Arabic like the site's and also finds a branch by its number. The native header owns Back.
 * At the top, for a member, «ادرس شعبة كل أسبوع» (owner round 5, F-18 a): it turns on the home section «شعبة الأسبوع»
 * (practice-core home sections, synced) and becomes «أوقف شعبة الأسبوع» while it is on.
 */

import React, { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, View, type ListRenderItem } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, CalendarCheck, CalendarX, SearchX, WifiOff } from 'lucide-react-native';
import { resolveHomeSections, setHomeSections, setHomeSectionVisible } from '@thekra/practice-core';
import { useBranches } from '@/lib/api/branches';
import { useIsOffline } from '@/lib/query-client';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useAuthStore } from '@/lib/stores/auth-store';
import { foldArabic, topicMeta } from '@/lib/topics';
import type { BranchesQuery, ImanBranchDto } from '@/lib/types/api';
import { GUTTER, space, useStyles, useTheme, type Theme } from '@/theme';
import { Button, EmptyState, ErrorState, Field, ListRow, Notice, PageHeader, Screen, Skeleton, toast } from '@/ui';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

const SKELETON_ROWS = ['s1', 's2', 's3', 's4', 's5', 's6'];
/** All 77 in one page (the API allows 100). */
const BRANCHES_QUERY: BranchesQuery = { limit: 100 };
const keyExtractor = (item: ImanBranchDto) => item.id;

const makeStyles = (t: Theme) => ({
  frame: { paddingHorizontal: 0, paddingTop: 0 },
  list: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space['4xl'] },
  header: { gap: space.xl, paddingBottom: space.sm },
  skeletonRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.md,
    minHeight: 64,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  skeletonText: { flex: 1, gap: space.sm },
});

const BranchRow = memo(function BranchRow({ branch, english }: { branch: ImanBranchDto; english: boolean }) {
  const { t } = useTranslation();
  const handlePress = useCallback(() => router.push(`/branches/${branch.number}`), [branch.number]);
  return (
    <ListRow
      icon={BookOpen}
      // شعب الإيمان: the map is the numbered list of the 77 branches (no grouping data exists in the database).
      title={`${branch.number} · ${english ? branch.title || t('branches.branchFallback', { number: branch.number }) : branch.titleAr}`}
      oneLine
      hint={topicMeta({ quoteCount: branch.quoteCount }, t)}
      onPress={handlePress}
    />
  );
});

/**
 * «ادرس شعبة كل أسبوع» / «أوقف شعبة الأسبوع» (F-18 a): the home section `week-branch`, members only (a visitor's home
 * has its fixed order). It also clears the round-3 device switch (`prefs.weekBranch`) so its one-time move into the
 * home sections cannot turn the section back on.
 */
function WeekBranchButton() {
  const { t } = useTranslation();
  const member = useAuthStore((s) => Boolean(s.user));
  const sections = usePracticeStore((s) => s.store.settings.homeSections);
  const setStore = usePracticeStore((s) => s.setStore);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  if (!member) return null;
  const on = resolveHomeSections(sections).some((s) => s.key === 'week-branch' && s.visible);

  function handlePress() {
    setStore((store) => setHomeSections(store, setHomeSectionVisible(store.settings.homeSections, 'week-branch', !on)));
    setPrefs((p) => (p.weekBranch ? { ...p, weekBranch: false } : p));
    toast(on ? t('branches.week.offToast') : t('branches.week.onToast'));
  }

  return (
    <Button
      label={on ? t('branches.week.stop') : t('branches.week.start')}
      icon={on ? CalendarX : CalendarCheck}
      variant={on ? 'outline' : 'solid'}
      onPress={handlePress}
      accessibilityHint={on ? undefined : t('branches.week.hint')}
    />
  );
}

function BranchRowsSkeleton() {
  const styles = useStyles(makeStyles);
  const { t } = useTranslation();
  return (
    <View accessibilityLabel={t('common.loading')}>
      {SKELETON_ROWS.map((key) => (
        <View key={key} style={styles.skeletonRow}>
          <Skeleton width={24} height={24} round />
          <View style={styles.skeletonText}>
            <Skeleton width="55%" height={16} />
            <Skeleton width={36} height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function BranchesScreen() {
  const { t } = useTranslation();
  const { english, colors } = useTheme();
  const styles = useStyles(makeStyles);
  const [search, setSearch] = useState('');
  const isOffline = useIsOffline();
  const { data: branches, isLoading, isError, isRefetching, refetch } = useBranches(BRANCHES_QUERY);

  const filtered = useMemo(() => {
    if (!branches) return [];
    const needle = foldArabic(search);
    if (!needle) return branches;
    return branches.filter(
      (b) => String(b.number) === needle || [b.titleAr, b.title ?? ''].some((name) => foldArabic(name).includes(needle)),
    );
  }, [branches, search]);

  const renderItem = useCallback<ListRenderItem<ImanBranchDto>>(({ item }) => <BranchRow branch={item} english={english} />, [english]);
  const handleRefresh = useCallback(() => void refetch(), [refetch]);
  const handleClear = useCallback(() => setSearch(''), []);
  const handleSearchEverywhere = useCallback(() => router.push({ pathname: '/search', params: { q: search.trim() } }), [search]);

  const header = (
    <View style={styles.header}>
      <PageHeader eyebrow={t('home.branchOverline')} title={t('branches.pageTitle')} lead={t('home.branchEntryDescription')} />
      <WeekBranchButton />
      {isOffline ? <Notice icon={WifiOff}>{t('common.offlineBanner')}</Notice> : null}
      <Field
        value={search}
        onChangeText={setSearch}
        placeholder={t('branches.searchPlaceholder')}
        accessibilityLabel={t('common.search')}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        onClear={handleClear}
        clearLabel={t('search.clear')}
      />
    </View>
  );

  const empty = isLoading ? (
    <BranchRowsSkeleton />
  ) : isError ? (
    <ErrorState message={t('errors.network')} onRetry={handleRefresh} />
  ) : (
    <EmptyState
      icon={SearchX}
      message={t('branches.noResults')}
      hint={search.trim() ? t('search.noResultsHint') : undefined}
      actionLabel={search.trim() ? t('search.everywhere') : undefined}
      onAction={handleSearchEverywhere}
    />
  );

  return (
    <Screen edges={['bottom']} scroll={false} contentStyle={styles.frame}>
      <FlatList
        data={filtered}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={isRefetching && !isLoading} onRefresh={handleRefresh} tintColor={colors.primary} colors={[colors.primary]} />
        }
      />
    </Screen>
  );
}
