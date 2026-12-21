/**
 * Motivations for one good deed, after the website's good-deed page (good-deeds/[slug]): the deed's name (a paired
 * page's shared title), description and the contemporary note, then the type tabs right under them (owner,
 * 2026-11-01), «أضف إلى خطتك» / «مُضاف إلى خطتك» on the title's line (the page's ONE action, round 6 C-12; when a
 * catalog habit maps to the deed), then inside the tab: its reward as a next-step note (unpaired only, under «الكل»), the
 * reading sections (its merit and reward,
 * the opposite sin's warning, a contemporary topic's derived groups), «من شعب الإيمان», and the opposite sin on an
 * unpaired page.
 * Core screen: good deed → motivations (mobile-plan §3).
 */

import React, { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AKHIRA_TOPIC, readingListKey } from '@thekra/practice-core';
import { useGoodDeed, useGoodDeedQuotesInfinite } from '@/lib/api/good-deeds';
import { buildTopicSections } from '@/lib/topics';
import type { GoodDeedQuotesMeta, TopicGroup } from '@/lib/types/api';
import { TopicQuoteList, useLastDefined, useTopicQuoteParams } from '@/components/TopicQuoteList';
import { DeedHabitAction, TopicBranchLinks } from '@/components/TopicTemplate';
import { useTheme } from '@/theme';
import { ListRow, NextStep, Section, Text } from '@/ui';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function MotivationsScreen() {
  const { slug, theme: themeParam } = useLocalSearchParams<{ slug: string; theme?: string }>();
  const { t } = useTranslation();
  const { english } = useTheme();
  const { filter, setFilter, theme, setTheme, params } = useTopicQuoteParams(themeParam);
  const query = useGoodDeedQuotesInfinite(slug ?? '', params);
  // The detail carries the pair and the contemporary flag, which the quotes page does not.
  const detail = useGoodDeed(slug ?? '');

  const firstPage = query.data?.pages[0];
  const deed = useLastDefined(firstPage?.data.goodDeed);
  // The API counts within the active filter, so the tab counts are the ones read under «الكل».
  const counts = useLastDefined(filter === 'ALL' ? (firstPage?.meta as GoodDeedQuotesMeta | undefined)?.countsByType : undefined);
  // The website's sub-topic chips (owner round 7, B2): `meta.themes` covers the whole page whatever the filter.
  const themeCounts = useLastDefined((firstPage?.meta as GoodDeedQuotesMeta | undefined)?.themes);
  const themes = useMemo(
    () => (themeCounts ?? []).map((chip) => ({ key: chip.key, label: english ? chip.en : chip.ar, count: chip.count })),
    [themeCounts, english],
  );
  const pair = detail.data?.pair ?? null;
  // «تذكّر الآخرة» (as on the website): not under «الطاعات» and about no deed, so no eyebrow and no deed sections.
  const akhira = slug === AKHIRA_TOPIC;
  const groupTitle = useCallback((group: TopicGroup) => (english ? group.name || group.nameAr : group.nameAr), [english]);
  const sections = useMemo(
    () =>
      buildTopicSections(query.data?.pages.map((p) => p.data) ?? [], {
        // A theme is one merged list (as on the website), without the section headings.
        sectioned: filter === 'ALL' && !theme && !akhira,
        ownTitle: pair ? t('motivations.pairVirtueHeading') : t('motivations.virtueHeading'),
        companionTitle: pair ? t('motivations.pairNeglectHeading') : t('motivations.neglectHeading'),
        groupTitle,
      }),
    [query.data, filter, theme, akhira, pair, t, groupTitle],
  );
  // As on the website: English shows the English description and reward or nothing, never Arabic prose; a paired
  // page is titled by the pair and carries no separate reward note.
  const reward = deed && !pair ? (english ? deed.reward : deed.rewardAr) : null;
  const name = deed ? (english ? deed.name || deed.nameAr : deed.nameAr) : null;
  const title = pair ? (english ? pair.titleEn : pair.titleAr) : name;
  const isContemporary = detail.data?.isContemporary ?? deed?.isContemporary ?? false;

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
      eyebrow={akhira ? undefined : t('motivations.eyebrow')}
      title={deed ? title : null}
      lead={deed ? (english ? deed.description : deed.descriptionAr) : null}
      meta={
        isContemporary ? (
          <Text variant="small" tone="muted">
            {t('motivations.contemporaryNote')}
          </Text>
        ) : null
      }
      emptyMessage={t('motivations.empty')}
      resumeList={slug ? readingListKey('deed', slug) : undefined}
      titleAction={deed ? <DeedHabitAction deed={deed.slug} /> : null}
      // Under the tabs: the reward → texts → شعب الإيمان → the opposite.
      intro={
        deed && reward && filter === 'ALL' ? (
          <NextStep title={t('motivations.reward')}>
            <Text variant={english ? 'body' : 'reading'}>{reward}</Text>
          </NextStep>
        ) : null
      }
      footer={
        <>
          <TopicBranchLinks branches={detail.data?.branches} />
          {!pair && detail.data?.oppositeSin ? (
            <Section title={t('topic.oppositeTitle')}>
              <View>
                <ListRow
                  icon={Feather}
                  title={english ? detail.data.oppositeSin.name || detail.data.oppositeSin.nameAr : detail.data.oppositeSin.nameAr}
                  onPress={() => router.push(`/sins/${detail.data?.oppositeSin?.slug ?? ''}`)}
                />
              </View>
            </Section>
          ) : null}
        </>
      }
    />
  );
}
