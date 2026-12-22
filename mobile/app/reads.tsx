/**
 * «المقروء» (on «الأبواب», owner 2026-12-11): every text the member marked read, in one place, the latest mark first.
 * The marks are in the practice store (practice-core `reads.ts`: set from a topic page's card or when the reader opens;
 * synced for a member, on the device for a guest); each text is read through the public quote API (`useQuote`) and shown
 * with the topic pages' own card and its quiet actions. The list grows a page at a time as it scrolls (up to
 * `READS_MAX` marks) and is virtualised. It keeps the texts it opened with: marking one unread here does not pull its
 * card away. A text no longer published is left out. The doors (owner, 2026-12-22) filter the whole list, then one topic
 * of a door, with the catalogues' chips; when they cannot be known the list works without them.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, View, type ListRenderItem } from 'react-native';
import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BookCheck, WifiOff } from 'lucide-react-native';
import { readDoorGroups, readIdsUnder, readSet, type ReadDoor, type ReadDoorGroup } from '@thekra/practice-core';
import { useQuote, useReadTopics } from '@/lib/api/quotes';
import { useLocalFirstScreen } from '@/lib/auth/require-sign-in';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useIsOffline } from '@/lib/query-client';
import { readQuoteIds } from '@/lib/topics';
import { ApiError } from '@/lib/types/api';
import { QuoteItem } from '@/components/TopicQuoteList';
import { GUTTER, space, useStyles, useTheme, type Theme } from '@/theme';
import { Button, Chip, EmptyState, ErrorState, Notice, PageHeader, QuoteCardSkeleton, Screen, Skeleton, Text } from '@/ui';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

const PAGE_SIZE = 10;
const NOT_FOUND = 404;
const NO_IDS: string[] = [];

/** The doors' own names, as on their pages. */
const DOOR_LABEL: Record<ReadDoor, string> = {
  'good-deeds': 'goodDeedPicker.title',
  sins: 'home.sinEntryLabel',
  akhira: 'home.akhiraEntryLabel',
  branches: 'branches.pageTitle',
};

const makeStyles = (t: Theme) => ({
  fill: { backgroundColor: t.colors.background },
  frame: { paddingHorizontal: 0, paddingTop: 0 },
  list: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space['4xl'] },
  header: { gap: space.lg, paddingBottom: space.xl },
  gap: { height: space.lg },
  filters: { gap: space.md },
  /** The rows run to the screen's edges, so a chip half off the edge says the row scrolls. */
  chipScroll: { marginHorizontal: -GUTTER },
  chipRow: { flexDirection: 'row' as const, gap: space.sm, paddingHorizontal: GUTTER },
  doorsError: { gap: space.md, alignItems: 'flex-start' as const },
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

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  const styles = useStyles(makeStyles);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} accessibilityLabel={label}>
      <View style={styles.chipRow}>{children}</View>
    </ScrollView>
  );
}

interface ReadsFilterProps {
  groups: readonly ReadDoorGroup[];
  /** Every text of the list still marked read. */
  total: number;
  /** The chosen door; null is «الكل». */
  group: ReadDoorGroup | null;
  /** The chosen topic of the door; null is all of them. */
  topic: string | null;
  onChange: (door: ReadDoor | null, topic?: string | null) => void;
}

/** The doors, then the topics of the chosen one. A door or topic with no text left goes, unless it is the chosen one. */
function ReadsFilter({ groups, total, group, topic, onChange }: ReadsFilterProps) {
  const { t } = useTranslation();
  const { english } = useTheme();
  const styles = useStyles(makeStyles);
  const doors = groups.filter((item) => item.count > 0 || item === group);
  if (doors.length === 0) return null;
  return (
    <View style={styles.filters}>
      <ChipRow label={t('reads.page.doorsLabel')}>
        <Chip label={t('reads.filter.all')} count={total} selected={!group} onPress={() => onChange(null)} />
        {doors.map((item) => (
          <Chip
            key={item.door}
            label={t(DOOR_LABEL[item.door])}
            count={item.count}
            selected={item === group}
            onPress={() => onChange(item === group ? null : item.door)}
          />
        ))}
      </ChipRow>
      {group && group.topics.length > 1 ? (
        // A new door starts its row from the beginning.
        <ChipRow key={group.door} label={t('reads.page.topicsLabel', { door: t(DOOR_LABEL[group.door]) })}>
          <Chip label={t('reads.filter.all')} selected={topic === null} onPress={() => onChange(group.door)} />
          {group.topics
            .filter((item) => item.count > 0 || item.slug === topic)
            .map((item) => (
              <Chip
                key={item.slug}
                label={english ? item.name || item.nameAr : item.nameAr}
                count={item.count}
                selected={item.slug === topic}
                onPress={() => onChange(group.door, item.slug === topic ? null : item.slug)}
              />
            ))}
        </ChipRow>
      ) : null}
    </View>
  );
}

function DoorsError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.doorsError}>
      <Notice>{t('reads.page.doorsError')}</Notice>
      <Button label={t('common.retry')} onPress={onRetry} variant="outline" size="sm" />
    </View>
  );
}

function ReadsHeader({ count, filter }: { count: number; filter: React.ReactNode }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const isOffline = useIsOffline();
  return (
    <View style={styles.header}>
      <PageHeader title={t('reads.page.title')} lead={t('reads.page.lead')} />
      {isOffline ? <Notice icon={WifiOff}>{t('common.offlineBanner')}</Notice> : null}
      {filter}
      {count > 0 ? (
        <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
          {t('reads.page.count', { count })}
        </Text>
      ) : null}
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
  const topics = useReadTopics(ids ?? NO_IDS);
  const [chosen, setChosen] = useState<{ door: ReadDoor | null; topic: string | null }>({ door: null, topic: null });
  const read = useMemo(() => readSet({ reads }), [reads]);
  const groups = useMemo(() => (topics.data ? readDoorGroups(topics.data.topics, read) : []), [topics.data, read]);
  const group = groups.find((item) => item.door === chosen.door) ?? null;
  const openIds = useMemo(() => {
    const unpublished = new Set(topics.data?.unpublished);
    return (ids ?? NO_IDS).filter((id) => !unpublished.has(id));
  }, [ids, topics.data]);
  const shownIds = useMemo(
    () => (topics.data && chosen.door ? readIdsUnder(openIds, topics.data.topics, chosen.door, chosen.topic) : openIds),
    [topics.data, chosen, openIds],
  );
  const countRead = (list: readonly string[]) => list.filter((id) => read.has(id)).length;
  const total = shownIds.length;
  const [shown, setShown] = useState(PAGE_SIZE);
  const data = useMemo(() => shownIds.slice(0, shown), [shownIds, shown]);
  const handleFilter = useCallback((door: ReadDoor | null, topic: string | null = null) => {
    setChosen({ door, topic });
    setShown(PAGE_SIZE);
  }, []);
  const handleEndReached = useCallback(() => setShown((n) => Math.min(n + PAGE_SIZE, total)), [total]);

  const empty =
    ids === null ? (
      <QuoteCardSkeleton />
    ) : (
      <EmptyState icon={BookCheck} message={t('reads.page.empty')} hint={t('reads.page.emptyHint')} actionLabel={t('tabs.doors')} onAction={openDoors} />
    );

  const filter = topics.isLoading ? (
    <Skeleton height={40} round />
  ) : topics.isError ? (
    <DoorsError onRetry={() => void topics.refetch()} />
  ) : (
    <ReadsFilter groups={groups} total={countRead(openIds)} group={group} topic={chosen.topic} onChange={handleFilter} />
  );

  if (!canOpen) return null;
  return (
    <Screen edges={['bottom']} scroll={false} contentStyle={styles.frame}>
      <Stack.Screen options={{ title: t('reads.page.title') }} />
      <FlatList
        data={data}
        keyExtractor={keyOf}
        renderItem={renderRead}
        ListHeaderComponent={<ReadsHeader count={countRead(shownIds)} filter={filter} />}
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
