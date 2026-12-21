/**
 * «المعرفة والقلب» on the app (redesign §4.5), mirroring the website's KnowledgeCards and HabitCards: «حصيلتي» with its
 * gratitude line and «والقبول من الله», the stories at moments (by Quote id only; hidden while an id is not filled), «شعبة الأسبوع», and the educational
 * cards («حلقة العادة», how a sin grows, «الاستمرار: ثلاث حقائق»). Rules are practice-core; texts come from the API.
 */

import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  branchesInPractice,
  branchOfWeek,
  CONSISTENCY_FACTS,
  gratitudeAyah,
  HABIT_LOOP_STEPS,
  SIN_STEPS,
  storyQuoteId,
  tallies,
  type LocalDate,
  type StoryMoment,
} from '@thekra/practice-core';
import { useBranch } from '@/lib/api/branches';
import { useEvidence, usePracticeCatalog } from '@/lib/api/practice';
import { QuoteLine } from '@/components/QuoteLine';
import { VerseRecitation } from '@/components/VerseAudioButton';
import { useAyah } from '@/lib/api/quran';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { formatAmount, habitFor } from '@/lib/practice/reminders';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { GradeBadge } from '@/components/GradeBadge';
import { BottomSheet } from '@/ui';
import { HadithGrade, QuoteType } from '@/lib/types/enums';
import type { QuoteDto } from '@/lib/types/api';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Button, ForwardChevron, Icon, Text } from '@/ui';
import { BookMarked, HeartHandshake, Info, Sparkles } from 'lucide-react-native';
import { planTitleOf } from './HeartCards';

const makeStyles = (t: Theme) => ({
  section: { gap: space.md },
  /** No top rule: the first row sits under its section title (A-05). */
  rows: {},
  row: { gap: 2, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.card, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.card },
  steps: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: space.xs },
  done: { gap: space.md, padding: space.lg, borderRadius: radius.card, backgroundColor: t.colors.accent },
  note: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.card,
  },
  notePressed: { backgroundColor: t.colors.muted },
  noteText: { flex: 1, minWidth: 0 },
  source: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: space.sm },
  sourceText: { flexShrink: 1 },
  weekRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.md,
    minHeight: 64,
    paddingVertical: space.md,
    borderRadius: radius.control,
  },
  weekText: { flex: 1, minWidth: 0, gap: 2 },
});

// ── «حصيلتي» ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * «حصيلتي» in «سجلّي»: each habit's total this month and since the start in its unit (practice-core `formatPlanAmount`
 * with correct Arabic plurals), «أنت تعمل على N شعب» when the habits' deeds map to branches, one rotating line (Quran
 * 16:53 / 49:17 by ayah) and «والقبول من الله». «تخفَّف» days stay inside its locked page.
 */
export function TallySection({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const styles = useStyles(makeStyles);
  const store = usePracticeStore((s) => s.store);
  const catalog = usePracticeCatalog(locale);
  const habits = catalog.data?.habits ?? [];
  const rows = useMemo(() => tallies(store, today), [store, today]);
  const branches = useMemo(() => branchesInPractice(store.plans, catalog.data?.deedBranches ?? {}), [store.plans, catalog.data]);
  const unitFallback = {
    minutes: t('practice.units.minutes'),
    count: t('practice.units.count'),
    times: t('practice.units.times'),
  };
  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header">
        {t('practice.tally.title')}
      </Text>
      {rows.length === 0 ? (
        <Text variant="small" tone="muted">
          {t('practice.tally.empty')}
        </Text>
      ) : (
        <>
          <Text variant="small" tone="muted">
            {t('practice.tally.lead')}
          </Text>
          <View style={styles.rows}>
            {rows.map((row) => {
              const plan = store.plans.find((p) => p.id === row.planId);
              if (!plan) return null;
              const habit = habitFor(plan, habits);
              const amount = (n: number) => formatAmount(n, plan.unit, habit, locale, unitFallback);
              return (
                <View key={row.planId} style={styles.row}>
                  <Text variant="body" weight="medium">
                    {planTitleOf(plan, habits, locale)}
                  </Text>
                  <Text variant="small" tone="muted">
                    {`${t('practice.tally.month', { amount: amount(row.month) })} · ${t('practice.tally.total', { amount: amount(row.total) })}`}
                  </Text>
                </View>
              );
            })}
          </View>
        </>
      )}
      {branches.length > 0 ? <Text variant="body">{t('practice.tally.branches', { count: branches.length })}</Text> : null}
      <GratitudeLine today={today} />
      <Text variant="body" tone="link">
        {t('practice.tally.acceptance')}
      </Text>
    </View>
  );
}

/** Quran 16:53 or 49:17 by day, the stored text only; hidden while it cannot be read. */
function GratitudeLine({ today }: { today: LocalDate }) {
  const locale = useUiLocale();
  const { surah, ayah } = gratitudeAyah(today);
  const verse = useAyah(surah, ayah, locale);
  if (!verse.data) return null;
  return <QuoteLine quote={verse.data} />;
}

// ── Stories at moments ──────────────────────────────────────────────────────────────────────────────────────

/**
 * A story by Quote id at its moment (heart-texts.yaml through the catalog), as one quiet line: an icon and the moment's
 * words («عملك المعتاد يُكتب لك»), framed so it reads as tappable. The text itself, its source and «اقرأ الشرح» open in
 * a small sheet (owner, 2026-11-03: never a full card in the page's flow). Nothing while the id is not filled.
 */
export function StoryLine({ moment }: { moment: StoryMoment }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const styles = useStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const catalog = usePracticeCatalog(locale);
  const id = storyQuoteId(moment, catalog.data?.stories);
  const evidence = useEvidence(id ? [id] : [], locale);
  const quote = id ? evidence.data?.get(id) : undefined;
  if (!quote) return null;
  const label = t(`practice.story.${moment}`);
  const isQuran = quote.type === QuoteType.QURAN_VERSE;
  const openStudy = () => {
    setOpen(false);
    router.push(`/quotes/study/${quote.id}`);
  };
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityHint={t('practice.story.openHint')}
        style={({ pressed }) => [styles.note, pressed && styles.notePressed]}
      >
        <Icon icon={HeartHandshake} size={18} tone="link" />
        <Text variant="small" weight="medium" style={styles.noteText}>
          {label}
        </Text>
        <Icon icon={Info} size={17} tone="muted" />
      </Pressable>
      <BottomSheet
        visible={open}
        title={label}
        onClose={() => setOpen(false)}
        footer={
          <Button
            icon={BookMarked}
            label={isQuran ? t('study.openTafsir') : t('study.openSharh')}
            variant="outline"
            onPress={openStudy}
            block
          />
        }
      >
        <QuoteTextBlock quote={quote} />
      </BottomSheet>
    </>
  );
}

/**
 * The story of a moment in full, for a sheet that already names the moment (the heart card's «عملك المعتاد يُكتب لك»):
 * the text, its grade and source, and «اقرأ الشرح». Nothing while the id is not filled or the text cannot be read.
 */
export function StoryBody({ moment, onLeave }: { moment: StoryMoment; onLeave?: () => void }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const styles = useStyles(makeStyles);
  const catalog = usePracticeCatalog(locale);
  const id = storyQuoteId(moment, catalog.data?.stories);
  const evidence = useEvidence(id ? [id] : [], locale);
  const quote = id ? evidence.data?.get(id) : undefined;
  if (!quote) return null;
  const isQuran = quote.type === QuoteType.QURAN_VERSE;
  return (
    <>
      <QuoteTextBlock quote={quote} />
      <Button
        icon={BookMarked}
        label={isQuran ? t('study.openTafsir') : t('study.openSharh')}
        variant="outline"
        onPress={() => {
          onLeave?.();
          router.push(`/quotes/study/${quote.id}`);
        }}
        block
      />
    </>
  );
}

/** A reviewed text read by id: the text (and its translation in English), its grade and its source. */
export function QuoteTextBlock({ quote }: { quote: QuoteDto }) {
  const locale = useUiLocale();
  const styles = useStyles(makeStyles);
  const isQuran = quote.type === QuoteType.QURAN_VERSE;
  const source = quoteSourceLine(quote, locale);
  const grade = quote.type === QuoteType.HADITH && !quote.isAthar ? quote.hadith?.grade : null;
  const isGraded = Boolean(grade) && grade !== HadithGrade.UNGRADED;
  return (
    <>
      <Text variant={isQuran ? 'quran' : 'reading'}>{quote.textAr}</Text>
      {locale === 'en' && quote.translation?.text ? <Text variant="body">{quote.translation.text}</Text> : null}
      {source || isGraded ? (
        <View style={styles.source}>
          {grade && isGraded ? <GradeBadge grade={grade} /> : null}
          {source ? (
            <Text variant="caption" tone="muted" style={styles.sourceText}>
              {source}
            </Text>
          ) : null}
        </View>
      ) : null}
      <VerseRecitation quote={quote} />
    </>
  );
}

/** «صحيح البخاري 2996» / «البقرة 2:255»: the source and its reference on one line, in the UI language. */
export function quoteSourceLine(quote: QuoteDto, locale: 'ar' | 'en'): string {
  if (quote.quran) {
    const surah = locale === 'en' ? quote.quran.surahName || quote.quran.surahNameAr : quote.quran.surahNameAr;
    return [surah, `${quote.quran.surahNumber}:${quote.quran.ayahNumber}`].filter(Boolean).join(' ');
  }
  const name = locale === 'en' ? quote.source.name || quote.source.nameAr : (quote.source.nameAr ?? quote.source.name);
  const ref = quote.hadith?.reference?.trim();
  if (ref && name && ref.includes(name)) return ref;
  return [name, ref].filter(Boolean).join(' · ');
}

// ── «شعبة الأسبوع» ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * «شعبة الأسبوع» (in «المزيد لليوم» of «ورد اليوم», and the home section): one compact row (owner, 2026-11-03): the label and number on top, the branch's title
 * under it (wrapping inside the row, never past the screen edge), opening its page.
 */
export function WeekBranchCard({ today, before }: { today: LocalDate; before?: React.ReactNode }) {
  const { t } = useTranslation();
  const locale = useUiLocale();
  const styles = useStyles(makeStyles);
  const number = branchOfWeek(today);
  const branch = useBranch(number);
  const title = branch.data ? (locale === 'en' ? branch.data.title : branch.data.titleAr) : null;
  if (!title) return null;
  const label = `${t('practice.weekBranch.title')} · ${number}`;
  return (
    <>
      {before}
      <Pressable
        onPress={() => router.push(`/branches/${number}`)}
        accessibilityRole="link"
        accessibilityLabel={`${label}: ${title}`}
        style={({ pressed }) => [styles.weekRow, pressed && styles.notePressed]}
      >
        <Icon icon={Sparkles} size={22} tone="link" strokeWidth={1.3} />
        <View style={styles.weekText}>
          <Text variant="caption" weight="medium" tone="link">
            {label}
          </Text>
          <Text variant="body" numberOfLines={2}>
            {title}
          </Text>
        </View>
        <ForwardChevron size={18} tone="muted" />
      </Pressable>
    </>
  );
}

// ── Educational cards ───────────────────────────────────────────────────────────────────────────────────────

function Steps({ steps }: { steps: string[] }) {
  const styles = useStyles(makeStyles);
  // The arrow points the way the line reads.
  const arrow = useUiLocale() === 'en' ? '→' : '←';
  return (
    <View style={styles.steps}>
      {steps.map((step, index) => (
        <Text key={step} variant="body">
          {index > 0 ? `${arrow} ${step}` : step}
        </Text>
      ))}
    </View>
  );
}

/** «حلقة العادة»: تنبيه → نية → عمل صغير → قبول وفرح → تكرار. */
export function HabitLoopCard() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        {t('practice.cards.loopTitle')}
      </Text>
      <Steps steps={HABIT_LOOP_STEPS.map((k) => t(`practice.cards.loop.${k}`))} />
      <Text variant="small" tone="muted">
        {t('practice.cards.loopHint')}
      </Text>
    </View>
  );
}

/** How a sin grows; `withSource` adds the line naming «الفوائد» (strategies screen only, never the main screens). */
export function SinStepsCard({ withSource = false }: { withSource?: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        {t('practice.cards.sinTitle')}
      </Text>
      <Steps steps={SIN_STEPS.map((k) => t(`practice.cards.sin.${k}`))} />
      <Text variant="small" tone="muted">
        {t('practice.cards.sinHint')}
      </Text>
      {withSource ? (
        <Text variant="small" tone="muted">
          {t('practice.cards.sinSource')}
        </Text>
      ) : null}
    </View>
  );
}

/** «الاستمرار: ثلاث حقائق». */
export function ConsistencyCard() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        {t('practice.cards.consistencyTitle')}
      </Text>
      {CONSISTENCY_FACTS.map((k) => (
        <Text key={k} variant="body">{`• ${t(`practice.cards.facts.${k}`)}`}</Text>
      ))}
    </View>
  );
}
