/**
 * The sections the app draws from the home page's set (practice-core `home.ts` keys), each a self-contained block that
 * hides itself when it has nothing to show:
 * - «أبواب الخير» (round 6, C-06: the reference's drawings and the website's action colours, `HomeDoors`; on
 *   «الأبواب»);
 * - «في لحظات مثل هذه» (round 6, C-09: our list from `GET /v1/home-moments`, the same for every user; hidden when
 *   empty) and «تذكرة مختارة» (on the home).
 */

import React from 'react';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Heart, MessageCircle, Pause, Sparkles, Sun, type LucideIcon } from 'lucide-react-native';
import {
  activePrograms,
  HOME_SECTIONS,
  type HomeSectionKey,
} from '@thekra/practice-core';
import { useHomeMoments, type HomeMomentDto } from '@/lib/api/home-moments';
import { useReminderOfTheDay } from '@/lib/api/quotes';
import { setMomentSource, usePracticeStore } from '@/lib/practice/practice-store';
import { useAuthStore } from '@/lib/stores/auth-store';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { FeaturedReminder } from '@/components/home/FeaturedReminder';
import { HomeDoors } from '@/components/home/HomeDoors';
import { space, useStyles } from '@/theme';
import { ListRow, Section, SectionHeader } from '@/ui';

const makeStyles = () => ({
  section: { gap: space.md },
});

/** The API's icon keys (home-moments.yaml) on lucide glyphs; an unknown key gets a neutral one. */
const MOMENT_ICONS: Record<string, LucideIcon> = { pause: Pause, sun: Sun, 'message-circle': MessageCircle, heart: Heart };

/** The title of a section, shared with the web (practice-core `HOME_SECTIONS`). */
export function useSectionTitle(key: HomeSectionKey): string {
  const locale = useUiLocale();
  const info = HOME_SECTIONS.find((s) => s.key === key);
  return info ? info[locale] : key;
}

/** The home sections the app draws (the website's «المصادر», «شعبة الأسبوع» and «مناسبة قريبة» are not among them). */
type AppHomeSection = Extract<HomeSectionKey, 'doors' | 'moments' | 'featured'>;

/**
 * One home section by key. `before` (the flower divider) is drawn only when the section has something to show, so a
 * section that hides itself never leaves two dividers in a row.
 */
export function HomeSection({ name, before }: { name: AppHomeSection; before?: React.ReactNode }) {
  switch (name) {
    case 'doors':
      return <DoorsSection before={before} />;
    case 'moments':
      return <MomentsSection before={before} />;
    case 'featured':
      return <FeaturedSection before={before} />;
  }
}

type Before = { before?: React.ReactNode };

// ── The public sections ────────────────────────────────────────────────────────────────────────────────────

function DoorsSection({ before }: Before) {
  const styles = useStyles(makeStyles);
  const title = useSectionTitle('doors');
  return (
    <>
      {before}
      <View style={styles.section}>
        <SectionHeader title={title} />
        <HomeDoors />
      </View>
    </>
  );
}

function MomentsSection({ before }: Before) {
  const title = useSectionTitle('moments');
  const moments = useHomeMoments();
  const programs = usePracticeStore((st) => st.store.programs);
  const signedIn = useAuthStore((st) => st.user !== null);
  // A row about a sin the member already works on opens «لحظة مجاهدة» for that program; every other row opens its page
  // (owner round 8, item 8: each row lands where its label promises).
  function openMoment(moment: HomeMomentDto) {
    const hasProgram = signedIn && moment.topic.type === 'sin' && activePrograms(programs).some((p) => p.sinSlug === moment.topic.slug);
    if (hasProgram) {
      setMomentSource(moment.topic.slug);
      router.push('/practice/moment');
      return;
    }
    router.push(moment.topic.path as Href);
  }
  const list = moments.data ?? [];
  // Ours, from the API; nothing to show (none published, loading, offline without a cache): no section, no divider.
  if (list.length === 0) return null;
  return (
    <>
      {before}
      <Section title={title}>
        <View>
          {list.map((moment, i) => (
            <ListRow
              key={moment.key}
              icon={MOMENT_ICONS[moment.icon] ?? Sparkles}
              title={moment.label}
              hint={moment.situation ?? undefined}
              onPress={() => openMoment(moment)}
              last={i === list.length - 1}
            />
          ))}
        </View>
      </Section>
    </>
  );
}

function FeaturedSection({ before }: Before) {
  const reminder = useReminderOfTheDay();
  // No text today (null), not loading and no error: nothing, not even the divider.
  if (!reminder.data && !reminder.isLoading && !reminder.isError) return null;
  return (
    <>
      {before}
      <FeaturedReminder
        quote={reminder.data}
        isLoading={reminder.isLoading}
        isError={reminder.isError}
        onRetry={() => void reminder.refetch()}
      />
    </>
  );
}
