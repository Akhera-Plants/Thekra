/**
 * Reminders for one sin, after the website's sin page (sins/[slug]): the sin's name and description, «كبيرة» with
 * its reference and the contemporary note, «تخفّف من هذه المعصية» on the title's line (every sin; once its program runs,
 * «مقفل ✓» while locked or «في خطتك» while open, round 6 C-15 / C-12: the page's one action, as on the website), then
 * the type tabs (and «مقروء / غير مقروء» once a text is read) right under them (owner, 2026-11-01), then inside the tab
 * the reading sections: what warns against it, the paired
 * deed's virtue (or the reward of leaving it for Allah), a contemporary topic's derived groups; then «من شعب الإيمان»,
 * the paired virtue, and the alternative good deeds last, only on an unpaired sin.
 * Core screen: sin → reminders (mobile-plan §3).
 */

import React, { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isHelpOnlySin } from '@thekra/practice-core';
import { Sprout } from 'lucide-react-native';
import { useSin, useSinQuotesInfinite } from '@/lib/api/sins';
import { buildTopicSections, kabiraReferenceLine } from '@/lib/topics';
import type { SinQuotesMeta, TopicGroup } from '@/lib/types/api';
import { SinRank } from '@/lib/types/enums';
import { TopicQuoteList, useLastDefined, useTopicQuoteParams } from '@/components/TopicQuoteList';
import { SinInPlanCapture, SinProgramStart } from '@/components/practice/TopicPracticeLinks';
import { SinHelpNote } from '@/components/practice/sin/SinHelpNote';
import { TopicBranchLinks } from '@/components/TopicTemplate';
import { useTheme } from '@/theme';
import { ListRow, Section, Text } from '@/ui';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function RemindersScreen() {
  const { slug, theme: themeParam } = useLocalSearchParams<{ slug: string; theme?: string }>();
  const { t } = useTranslation();
  const { english } = useTheme();
  const { filter, setFilter, theme, setTheme, params } = useTopicQuoteParams(themeParam);
  const query = useSinQuotesInfinite(slug ?? '', params);
  // The detail carries what the quotes page does not: the pair, the rank reference, the contemporary flag.
  const detail = useSin(slug ?? '');

  const firstPage = query.data?.pages[0];
  const sin = useLastDefined(firstPage?.data.sin);
  // The API counts within the active filter, so the tab counts are the ones read under «الكل».
  const counts = useLastDefined(filter === 'ALL' ? (firstPage?.meta as SinQuotesMeta | undefined)?.countsByType : undefined);
  // The website's sub-topic chips (owner round 7, B2): `meta.themes` covers the whole page whatever the filter.
  const themeCounts = useLastDefined((firstPage?.meta as SinQuotesMeta | undefined)?.themes);
  const themes = useMemo(
    () => (themeCounts ?? []).map((chip) => ({ key: chip.key, label: english ? chip.en : chip.ar, count: chip.count })),
    [themeCounts, english],
  );
  const paired = Boolean(detail.data?.pair);
  const groupTitle = useCallback((group: TopicGroup) => (english ? group.name || group.nameAr : group.nameAr), [english]);
  const sections = useMemo(
    () =>
      buildTopicSections(query.data?.pages.map((p) => p.data) ?? [], {
        // A theme is one merged list (as on the website), without the section headings.
        sectioned: filter === 'ALL' && !theme,
        ownTitle: paired ? t('reminders.pairWarningHeading') : t('reminders.warningHeading'),
        companionTitle: paired ? t('reminders.pairRewardHeading') : t('reminders.rewardHeading'),
        groupTitle,
      }),
    [query.data, filter, theme, paired, t, groupTitle],
  );
  // A paired page is one topic with its virtue: «بدلًا من ذلك» is for an unpaired sin only (as on the website).
  const alternatives = detail.isLoading || paired ? [] : (firstPage?.data.alternatives ?? []);
  const isKabira = detail.data?.rank === SinRank.KABIRA && Boolean(detail.data.rankReference);
  const isContemporary = detail.data?.isContemporary ?? sin?.isContemporary ?? false;

  return (
    <TopicQuoteList
      query={query}
      sections={sections}
      counts={counts}
      filter={filter}
      onFilterChange={setFilter}
      themes={themes}
      theme={theme}
      onThemeChange={setTheme}
      eyebrow={t('reminders.eyebrow')}
      title={sin ? (english ? sin.name || sin.nameAr : sin.nameAr) : null}
      lead={sin ? (english ? sin.description : sin.descriptionAr) : null}
      meta={
        sin ? (
          <>
            <SinInPlanCapture sin={sin.slug} />
            {isKabira && detail.data ? (
              <Text variant="small" tone="muted">
                {/* The reference is stored in Arabic: the English view shows the rank alone. */}
                {english ? t('reminders.kabira') : `${t('reminders.kabira')} · ${kabiraReferenceLine(detail.data.rankReference ?? '')}`}
              </Text>
            ) : null}
            {isContemporary ? (
              <Text variant="small" tone="muted">
                {t('reminders.contemporaryNote')}
              </Text>
            ) : null}
            {isHelpOnlySin(sin.slug) ? <SinHelpNote /> : null}
          </>
        ) : null
      }
      emptyMessage={t('reminders.empty')}
      titleAction={sin ? <SinProgramStart sin={sin.slug} /> : null}
      // Under the tabs: texts → شعب الإيمان → the opposite. «لحظة مجاهدة» opens from the program, the header and «عاداتي».
      footer={
        <>
        <TopicBranchLinks branches={detail.data?.branches} />
        {detail.data?.pair ? (
          <Section title={t('topic.pairTitle')}>
            <View>
              <ListRow
                icon={Sprout}
                title={english ? detail.data.pair.titleEn : detail.data.pair.titleAr}
                onPress={() => router.push(`/good-deeds/${detail.data?.pair?.do ?? ''}`)}
              />
            </View>
          </Section>
        ) : null}
        {alternatives.length > 0 ? (
          <Section title={t('reminders.alternatives')}>
            <View>
              {alternatives.map((alt) => (
                <ListRow
                  key={alt.id}
                  icon={Sprout}
                  title={english ? alt.name || alt.nameAr : alt.nameAr}
                  onPress={() => router.push(`/good-deeds/${alt.slug}`)}
                />
              ))}
            </View>
          </Section>
        ) : null}
        </>
      }
    />
  );
}
