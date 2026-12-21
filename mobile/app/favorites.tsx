/**
 * «المحفوظات» (owner round 5, F-22 a: one home for both on the app and the web), opened from «المزيد», in two tabs:
 * «النصوص» (the saved quote cards, after the website's favorites page; offline-capable, served from the cache without a
 * connection, see `useFavorites`) and «تذكيراتي» (the user's own lines, `MyRemindersPanel`, the only place they are
 * written), under the reference's line «احتفظ بما تحب أن تعود إليه» (round 6, C-14). The tab is a `?tab=texts|reminders` query (practice-core nav-map); the old `?part=mine` and the old
 * practice/my-reminders route land on «تذكيراتي». A guest sees why to sign in and the way to do it; an empty list
 * points to where texts are found.
 */

import React, { memo, useCallback, useState } from 'react';
import { FlatList, RefreshControl, View, type ListRenderItem } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Bookmark, BookmarkPlus, WifiOff } from 'lucide-react-native';
import { useFavorites, useToggleFavorite } from '@/lib/api/favorites';
import { useAuthStore } from '@/lib/stores/auth-store';
import { QuoteCard } from '@/components/QuoteCard';
import { GUTTER, space, useStyles, useTheme, type Theme } from '@/theme';
import { useIsOffline } from '@/lib/query-client';
import { MyRemindersPanel } from '@/components/practice/MyRemindersPanel';
import { favoritesTab, type SavedTab as Part } from '@/lib/saved-tabs';
import { EmptyState, ErrorState, Notice, PageHeader, QuoteCardSkeleton, Screen, SegmentTabs, type SegmentItem } from '@/ui';
import type { QuoteDto } from '@/lib/types/api';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

const SKELETON_COUNT = 3;

const makeStyles = (t: Theme) => ({
  list: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space['4xl'] },
  header: { gap: space.lg, paddingBottom: space.xl },
  gap: { height: space.lg },
  skeletons: { gap: space.lg },
  fill: { backgroundColor: t.colors.background },
});

const FavoriteQuoteItem = memo(function FavoriteQuoteItem({ quote }: { quote: QuoteDto }) {
  const { isFavorite, toggle } = useToggleFavorite(quote.id);
  return <QuoteCard quote={quote} isFavorite={isFavorite} onToggleFavorite={toggle} />;
});

const renderFavorite: ListRenderItem<QuoteDto> = ({ item }) => <FavoriteQuoteItem quote={item} />;
const keyOf = (item: QuoteDto) => item.id;

function Gap() {
  const styles = useStyles(makeStyles);
  return <View style={styles.gap} />;
}



function FavoritesHeader({ part, onPart }: { part: Part; onPart?: (part: Part) => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const isOffline = useIsOffline();
  const parts: SegmentItem<Part>[] = [
    { key: 'texts', label: t('favorites.tabTexts') },
    { key: 'reminders', label: t('myReminders.title') },
  ];
  return (
    <View style={styles.header}>
      <PageHeader title={t('favorites.title')} lead={t('favorites.lead')} />
      {onPart ? <SegmentTabs items={parts} value={part} onChange={onPart} /> : null}
      {isOffline && part === 'texts' ? <Notice icon={WifiOff}>{t('common.offlineBanner')}</Notice> : null}
    </View>
  );
}

export default function FavoritesScreen() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const user = useAuthStore((s) => s.user);
  const params = useLocalSearchParams<{ tab?: string; part?: string }>();
  const [part, setPart] = useState<Part>(() => favoritesTab(params));
  const { data: favorites, isLoading, isError, refetch } = useFavorites();
  const [isPulling, setIsPulling] = useState(false);

  const handleRefresh = useCallback(async () => {
    setIsPulling(true);
    try {
      await refetch();
    } finally {
      setIsPulling(false);
    }
  }, [refetch]);

  if (!user) {
    return (
      <Screen edges={['bottom']}>
        <Stack.Screen options={{ title: t('favorites.title') }} />
        <FavoritesHeader part="texts" />
        <EmptyState
          icon={BookmarkPlus}
          message={t('favorites.signInPrompt')}
          hint={t('auth.guestNote')}
          actionLabel={t('auth.loginButton')}
          onAction={() => router.push('/(auth)/login')}
        />
      </Screen>
    );
  }

  if (part === 'reminders') {
    return (
      <Screen edges={['bottom']} keyboard>
        <Stack.Screen options={{ title: t('favorites.title') }} />
        <FavoritesHeader part={part} onPart={setPart} />
        <MyRemindersPanel />
      </Screen>
    );
  }

  const empty = isError ? (
    <ErrorState onRetry={() => void refetch()} />
  ) : isLoading ? (
    <View style={styles.skeletons}>
      {Array.from({ length: SKELETON_COUNT }, (_, i) => (
        <QuoteCardSkeleton key={`skeleton-${i}`} />
      ))}
    </View>
  ) : (
    <EmptyState
      icon={Bookmark}
      message={t('favorites.empty')}
      hint={t('favorites.emptyHint')}
      actionLabel={t('favorites.emptyAction')}
      onAction={() => router.navigate('/')}
    />
  );

  return (
    <Screen edges={['bottom']} scroll={false} contentStyle={{ paddingHorizontal: 0, paddingTop: 0 }}>
      <Stack.Screen options={{ title: t('favorites.title') }} />
      <FlatList
        data={isError ? [] : (favorites ?? [])}
        keyExtractor={keyOf}
        renderItem={renderFavorite}
        ListHeaderComponent={<FavoritesHeader part={part} onPart={setPart} />}
        ListEmptyComponent={empty}
        ItemSeparatorComponent={Gap}
        style={styles.fill}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={isPulling}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.card}
          />
        }
      />
    </Screen>
  );
}
