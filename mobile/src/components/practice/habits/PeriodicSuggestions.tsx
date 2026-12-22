/**
 * The periodic suggestions (periodic-suggestions.ts; owner 2026-12-10): «أعمال تترك أثرًا في القلب» inside «أضف
 * عملًا دوريًا», and «فرائض دورية» under the five prayers of «فرائضي». A suggestion row adds the act through the «عمل من
 * عندك» screen (`?suggestion=`), which keeps the periodic limit; its quiet «فضلها» opens the good-deed topic page with
 * the verified texts, when one exists. «فرائض دورية» itself is in LayoutTabs.tsx.
 */

import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Sprout, type LucideIcon } from 'lucide-react-native';
import {
  offeredHeartSuggestions,
  suggestionTextKey,
  type FardPeriodicKey,
  type HeartSuggestion,
  type HeartSuggestionKey,
  type SuggestionGroup,
} from '@/lib/practice/periodic-suggestions';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Icon, SectionHeader, Text } from '@/ui';

const makeStyles = (t: Theme) => ({
  group: { gap: space.xs },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  main: { flex: 1, minWidth: 0, flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md, paddingVertical: space.lg, minHeight: 64 },
  pressed: { opacity: 0.7 },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  link: { minHeight: 44, justifyContent: 'center' as const, paddingHorizontal: space.md, borderRadius: radius.control, borderWidth: 1, borderColor: t.colors.controlBorder, backgroundColor: t.colors.card },
  linkPressed: { backgroundColor: t.colors.accent, borderColor: t.colors.ring },
});

interface ISuggestionRowProps {
  icon: LucideIcon;
  suggestion: HeartSuggestionKey | FardPeriodicKey;
  topic?: string;
  /** A muted line under the rhythm (a disputed narration). */
  note?: string;
  last: boolean;
  /** Runs the navigation after its own step (the add sheet closes first). */
  onPick?: (open: () => void) => void;
}

/** The title and its rhythm (a tap adds it), and «فضلها» beside them when a topic page exists. */
function SuggestionRow({ icon, suggestion, topic, note, last, onPick }: ISuggestionRowProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const title = t(suggestionTextKey(suggestion, 'title'));
  const rhythm = t(suggestionTextKey(suggestion, 'rhythm'));
  const open = () => router.push({ pathname: '/practice/periodic-custom', params: { suggestion } });
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <Pressable
        onPress={() => (onPick ? onPick(open) : open())}
        accessibilityRole="button"
        accessibilityLabel={`${t('homeLayout.periodic.addOne', { act: title })}, ${rhythm}`}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <Icon icon={icon} size={24} tone="link" strokeWidth={1.3} />
        <View style={styles.texts}>
          <Text variant="body">{title}</Text>
          <Text variant="caption" tone="muted">
            {rhythm}
          </Text>
          {note ? (
            <Text variant="caption" tone="muted">
              {note}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {topic ? (
        <Pressable
          onPress={() => router.push(`/good-deeds/${topic}`)}
          accessibilityRole="link"
          accessibilityLabel={`${t('homeLayout.periodic.virtue')}: ${title}`}
          style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}
        >
          <Text variant="small" weight="medium" tone="link">
            {t('homeLayout.periodic.virtue')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const GROUP_TITLE_KEYS: Readonly<Record<SuggestionGroup, string>> = {
  heart: 'homeLayout.periodic.heartTitle',
  worship: 'homeLayout.periodic.worshipTitle',
};
const SUGGESTION_GROUPS: readonly SuggestionGroup[] = ['heart', 'worship'];

/**
 * «أعمال تترك أثرًا في القلب» and «عبادات في الأسبوع والشهر» in «أضف عملًا دوريًا»: the ones not added yet. `onPick`
 * closes the sheet first.
 */
export function HeartSuggestionsGroup({ onPick }: { onPick: (fn: () => void) => void }) {
  const plans = usePracticeStore((s) => s.store.plans);
  const { t } = useTranslation();
  const offered = useMemo(() => offeredHeartSuggestions(plans, (key) => t(suggestionTextKey(key, 'title'))), [plans, t]);
  return (
    <>
      {SUGGESTION_GROUPS.map((group) => (
        <SuggestionGroupList key={group} group={group} items={offered.filter((s) => s.group === group)} onPick={onPick} />
      ))}
    </>
  );
}

function SuggestionGroupList({ group, items, onPick }: { group: SuggestionGroup; items: HeartSuggestion[]; onPick: (fn: () => void) => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  if (items.length === 0) return null;
  return (
    <View style={styles.group}>
      <SectionHeader size="heading" title={t(GROUP_TITLE_KEYS[group])} />
      <View>
        {items.map((s, i) => (
          <SuggestionRow
            key={s.key}
            icon={Sprout}
            suggestion={s.key}
            topic={s.topic}
            note={s.note ? t(`homeLayout.periodic.suggestions.${s.key}.note`) : undefined}
            last={i === items.length - 1}
            onPick={onPick}
          />
        ))}
      </View>
    </View>
  );
}
