/**
 * «المقروء» (on «الأبواب», owner 2026-12-11): every text the member marked read, in one place, the latest mark first.
 * The marks are in the practice store (practice-core `reads.ts`: set from a topic page's card or when the reader opens;
 * synced for a member, on the device for a guest); each text is read through the public quote API (`useQuote`) and shown
 * with the topic pages' own card and its quiet actions. The list grows a page at a time as it scrolls (up to
 * `READS_MAX` marks) and is virtualised. It keeps the texts it opened with: marking one unread here does not pull its
 * card away. A text no longer published is left out.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, View, type ListRenderItem } from 'react-native';
import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BookCheck, WifiOff } from 'lucide-react-native';
import { useQuote } from '@/lib/api/quotes';
import { useLocalFirstScreen } from '@/lib/auth/require-sign-in';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useIsOffline } from '@/lib/query-client';
import { readQuoteIds } from '@/lib/topics';
import { ApiError } from '@/lib/types/api';
import { QuoteItem } from '@/components/TopicQuoteList';
import { GUTTER, space, useStyles, type Theme } from '@/theme';
import { EmptyState, ErrorState, Notice, PageHeader, QuoteCardSkeleton, Screen, Text } from '@/ui';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

const PAGE_SIZE = 10;
const NOT_FOUND = 404;

const makeStyles = (t: Theme) => ({
  fill: { backgroundColor: t.colors.background },
  frame: { paddingHorizontal: 0, paddingTop: 0 },
  list: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space['4xl'] },
  header: { gap: space.lg, paddingBottom: space.xl },
  gap: { height: space.lg },
});

/** One read text: a skeleton while it loads, a retry when it fails, nothing when it is no longer published. */
function ReadQuoteRow({ id }: { id: string }) {
  const { data: quote, isLoading, isError, error, refetch } = useQuote(id);
  const handleRetry = useCallback(() => void refetch(), [refetch]);
  if (isLoading) return <QuoteCardSkeleton />;
  if (isError) return error instanceof ApiError && error.status === NOT_FOUND ? null : <ErrorState onRetry={handleRetry} />;
  return quote ? <QuoteItem quote={quote} /> : null;
}

const renderRead: ListRenderItem<string> = ({ item }) => <ReadQuoteRow id={item} />;
const keyOf = (id: string) => id;

function Gap() {
  const styles = useStyles(makeStyles);
  return <View style={styles.gap} />;
}

function ReadsHeader({ count }: { count: number }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const isOffline = useIsOffline();
  return (
    <View style={styles.header}>
      <PageHeader title={t('reads.page.title')} lead={t('reads.page.lead')} />
      {count > 0 ? (
        <Text variant="small" tone="muted">
          {t('reads.page.count', { count })}
        </Text>
      ) : null}
      {isOffline ? <Notice icon={WifiOff}>{t('common.offlineBanner')}</Notice> : null}
    </View>
  );
}

const openDoors = () => router.navigate('/doors');

export default function ReadsScreen() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const hydrated = usePracticeStore((s) => s.hydrated);
  const reads = usePracticeStore((s) => s.store.reads);
  // Marks linked to an account wait for its sign-in (a guest's own are open).
  const canOpen = useLocalFirstScreen('/reads');
  // Taken once the device store is read, then kept for the visit.
  const [ids, setIds] = useState<string[] | null>(null);
  if (hydrated && canOpen && ids === null) setIds(readQuoteIds(reads));
  const total = ids?.length ?? 0;
  const [shown, setShown] = useState(PAGE_SIZE);
  const data = useMemo(() => (ids ?? []).slice(0, shown), [ids, shown]);
  const handleEndReached = useCallback(() => setShown((n) => Math.min(n + PAGE_SIZE, total)), [total]);

  const empty =
    ids === null ? (
      <QuoteCardSkeleton />
    ) : (
      <EmptyState icon={BookCheck} message={t('reads.page.empty')} hint={t('reads.page.emptyHint')} actionLabel={t('tabs.doors')} onAction={openDoors} />
    );

  if (!canOpen) return null;
  return (
    <Screen edges={['bottom']} scroll={false} contentStyle={styles.frame}>
      <Stack.Screen options={{ title: t('reads.page.title') }} />
      <FlatList
        data={data}
        keyExtractor={keyOf}
        renderItem={renderRead}
        ListHeaderComponent={<ReadsHeader count={total} />}
        ListEmptyComponent={empty}
        ItemSeparatorComponent={Gap}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.6}
        initialNumToRender={4}
        windowSize={7}
        style={styles.fill}
        contentContainerStyle={styles.list}
      />
    </Screen>
  );
}
