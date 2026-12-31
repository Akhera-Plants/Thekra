/**
 * The topic template on the app (redesign §4.5): the title, the type tabs right under it (owner, 2026-11-01: every
 * text goes under the tabs), then inside the tab: ONE action, the texts (TopicQuoteList; «الميزان» is no longer shown, owner round 3), «من شعب الإيمان» as links, then the
 * opposite. Data comes from the topic detail endpoints; nothing here is typed text.
 */

import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BookHeart, Check, Feather, Leaf, MoonStar, Plus, Sprout } from 'lucide-react-native';
import { usePracticeCatalog } from '@/lib/api/practice';
import { pick } from '@/lib/practice/catalog-types';
import { usePracticeAccess } from '@/lib/auth/require-sign-in';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import type { TopicBranchDto } from '@/lib/types/api';
import { space, useStyles, type Theme } from '@/theme';
import { Button, ListRow, Section, Text } from '@/ui';


const makeStyles = (_t: Theme) => ({
  stack: { gap: space.md },
  chapter: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: space.sm },
});

/** A chapter's pointer to «محاسبة المساء» (catalog `see`). */
const SEE_EVENING_REVIEW = 'evening-review';

/** «من شعب الإيمان» on a sin or good-deed page: each branch of the topic, opening its page. */
export function TopicBranchLinks({ branches }: { branches: readonly TopicBranchDto[] | undefined }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  if (!branches || branches.length === 0) return null;
  return (
    <Section title={t('topic.branchesTitle')}>
      <View>
        {branches.map((branch) => (
          <ListRow
            key={branch.number}
            icon={BookHeart}
            title={`${branch.number} · ${locale === 'en' ? branch.title || t('branches.branchFallback', { number: branch.number }) : branch.titleAr}`}
            onPress={() => router.push(`/branches/${branch.number}`)}
          />
        ))}
      </View>
    </Section>
  );
}

/** On a branch page: its good deeds and sins (ImanBranchGoodDeed / ImanBranchSin), as links. */
export function BranchRelatedLinks({
  goodDeeds,
  sins,
}: {
  goodDeeds: readonly { slug: string; name: string; nameAr: string }[];
  sins: readonly { slug: string; name: string; nameAr: string }[];
}) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  if (goodDeeds.length === 0 && sins.length === 0) return null;
  const label = (item: { name: string; nameAr: string }) => (locale === 'en' ? item.name || item.nameAr : item.nameAr);
  return (
    <Section title={t('topic.branchRelatedTitle')}>
      <View>
        {goodDeeds.map((deed) => (
          <ListRow key={`d-${deed.slug}`} icon={Sprout} title={label(deed)} onPress={() => router.push(`/good-deeds/${deed.slug}`)} />
        ))}
        {sins.map((sin) => (
          <ListRow key={`s-${sin.slug}`} icon={Feather} title={label(sin)} onPress={() => router.push(`/sins/${sin.slug}`)} />
        ))}
      </View>
    </Section>
  );
}

/**
 * The ONE action of a good-deed page, on its title line opposite the title (owner round 6, C-12; a `sm` button):
 * «أضف إلى خطتك» (solid) opens the add flow with this deed's catalog habit chosen (a people list opens its list);
 * «مُضاف إلى خطتك» (outlined, with a check) opens the habit when it is already in the plan. Hidden when no catalog habit
 * maps to the deed. No line under it (the «ابدأ صغيرًا» advice belongs to the add flow's step).
 */
export function DeedHabitAction({ deed }: { deed: string }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const catalog = usePracticeCatalog(locale);
  const plans = usePracticeStore((s) => s.store.plans);
  // «في خطتك» only for the visitor's own habits: a copy linked to an account waits for its sign-in.
  const isPlanShown = usePracticeAccess() === 'open';
  const habits = catalog.data?.habits.filter((h) => h.deed === deed) ?? [];
  const styles = useStyles(makeStyles);
  const habit = habits.find((h) => !h.people && h.kind !== 'periodic') ?? habits[0];
  if (!habit) return null;
  const plan = isPlanShown ? plans.find((p) => (p.habitKey ?? p.id) === habit.key) : undefined;
  // A chapter of good (catalog `track: chapter`, owner 2026-12-22) is not a habit: it points to the habits under it.
  if (habit.track === 'chapter' && !plan) {
    const see = habit.see ?? [];
    const pointed = see.flatMap((key) => catalog.data?.habits.find((h) => h.key === key) ?? []);
    if (see.length === 0) return null;
    return (
      <View style={styles.chapter}>
        <Text variant="small" tone="muted">
          {t(pointed.length > 0 ? 'topic.chapterSee' : 'topic.chapterEvening')}
        </Text>
        {pointed.map((h) => (
          <Button
            key={h.key}
            label={pick(h, 'title', locale)}
            icon={Plus}
            variant="outline"
            size="sm"
            onPress={() => router.push({ pathname: '/practice/add', params: { habit: h.key } })}
          />
        ))}
        {see.includes(SEE_EVENING_REVIEW) ? (
          <Button label={t('topic.eveningReview')} icon={MoonStar} variant="outline" size="sm" onPress={() => router.push('/habits?tab=review')} />
        ) : null}
      </View>
    );
  }
  if (plan && !habit.people) {
    return (
      <Button label={t('topic.inPlan')} icon={Check} variant="outline" size="sm" onPress={() => router.push(`/practice/plan/${plan.id}`)} />
    );
  }
  return (
    <Button
      label={t('topic.addToPlan')}
      size="sm"
      onPress={() =>
        habit.people
          ? router.push({ pathname: '/practice/kinship', params: { circle: habit.people } })
          : router.push({ pathname: '/practice/add', params: { habit: habit.key } })
      }
    />
  );
}
