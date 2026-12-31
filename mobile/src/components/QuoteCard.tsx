/**
 * QuoteCard: the website's quote card (frontend/src/components/shared/quote/QuoteCard.tsx) on the app theme.
 * - Header: the type pill (primary at 10%, icon + «آية قرآنية» / «حديث نبوي» / «أثر») with the grade seal beside it
 *   (round 7, B3), then the reference capsule (surah | 2:255, or source | reference; never «القرآن الكريم», B8), the
 *   narrator and the grade-citation line without the book the capsule names (B4); share and favorite at the end.
 * - Body: Uthmani verse text in Amiri Quran; hadith and sayings in Plex at reading size. English UI with a
 *   translation shows it in Source Serif under the Arabic.
 * - ONE action (owner round 6, C-12): «عرض التفسير» (verses) / «عرض الشرح» (hadith), opening the reader
 *   (quotes/study/[id]: the text, «وجه التذكير» for the topic link `linkId`, the tafsirs or sharh inline). No «لماذا
 *   هذه الآية؟» and no separate tafsir button any more.
 * - On a topic page, the read mark (round 6; practice-core `reads.ts`): «تعليم كمقروء» / «مقروء», a bordered button the
 *   same size as the solid «عرض التفسير» beside it (round 7, B5); a tap switches it. The reader marks a text read when
 *   it opens.
 * - Tapping the text opens the quote page, except on that page.
 * Share opens the share sheet (text or image, C-08); it sends the text, its attribution and the public link only,
 * never anything about the user.
 */

import React, { useCallback, useRef, useState } from 'react';
import { Pressable, View, type NativeSyntheticEvent, type TextLayoutEventData } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BookMarked, BookOpen, Bookmark, BookmarkCheck, Check, CheckCheck, ChevronDown, ChevronUp, MessageSquareQuote, Share2, type LucideIcon } from 'lucide-react-native';
import { isQuoteId, setRead } from '@thekra/practice-core';
import { usePracticeAccess } from '@/lib/auth/require-sign-in';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { ShareSheet } from '@/components/share/ShareSheet';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Button, ButtonPair, IconButton } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { Popover } from '@/ui/Popover';
import { AtharNote, hasAtharNote } from './AtharNote';
import { WeakHadithNote } from './WeakHadithNote';
import { GradeBadge } from './GradeBadge';
import { VerseRecitation } from './VerseAudioButton';
import { collapsedText, stripOuterQuotes } from '@/lib/quote-text';
import { QuotedVerseText } from '@/components/QuotedVerseText';
import { HadithGrade, QuoteType } from '@/lib/types/enums';
import type { QuoteDto } from '@/lib/types/api';
import { atharSpeakerLine, collectorReferences, gradeCitationLine, type QuoteShareLabels } from '@/lib/share/quote-share';

interface QuoteCardProps {
  quote: QuoteDto;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  /** Show the share action (default true). */
  shareable?: boolean;
  /** On the quote page itself: the site's weak notice, and the text does not link to the page. */
  detail?: boolean;
  /** The topic↔text link (`TopicText.link.id`): the reader shows that link's «وجه التذكير». */
  linkId?: string | null;
  /** @deprecated Owner round 7 (B5): «عرض التفسير» is solid on every card now. Kept so callers compile; ignored. */
  primaryExplain?: boolean;
  /** Show the read mark «مقروء» / «غير مقروء» (topic pages). */
  showRead?: boolean;
}

/** A list card shows the first lines of a long narration; «اقرأ كاملًا» opens the rest in place (as on the site). */
const COLLAPSED_LINES = 4;

const TYPE: Record<QuoteType, { key: string; icon: LucideIcon }> = {
  [QuoteType.QURAN_VERSE]: { key: 'quran', icon: BookOpen },
  [QuoteType.HADITH]: { key: 'hadith', icon: MessageSquareQuote },
  [QuoteType.SCHOLAR_QUOTE]: { key: 'scholar', icon: BookOpen },
  [QuoteType.BOOK_EXCERPT]: { key: 'book', icon: BookOpen },
};

const makeStyles = (t: Theme) => ({
  card: {
    backgroundColor: t.colors.card,
    borderColor: t.colors.border,
    borderWidth: 1,
    borderRadius: radius.quote,
    padding: space.xl,
    gap: space.xl,
  },
  top: { gap: space.md },
  header: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: space.md },
  meta: { flex: 1, alignItems: 'flex-start' as const, gap: space.sm },
  typePill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: t.colors.primarySoft,
  },
  typePillQuiet: { backgroundColor: t.colors.muted },
  typePillPressed: { opacity: 0.7 },
  capsuleRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: space.sm },
  capsule: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.background,
    maxWidth: '100%' as const,
  },
  capsuleRule: { width: 1, height: 12, backgroundColor: t.colors.border },
  actions: { flexDirection: 'row' as const, alignItems: 'center' as const },
  body: { gap: space.sm },
  measure: { position: 'absolute' as const, start: 0, end: 0, opacity: 0 },
  bodyPressed: { opacity: 0.7 },
});

export function QuoteCard({ quote, isFavorite = false, onToggleFavorite, shareable = true, detail, linkId, showRead = false }: QuoteCardProps) {
  const { t, i18n } = useTranslation();
  const styles = useStyles(makeStyles);
  const arabicUI = i18n.language !== 'en';
  const isQuran = quote.type === QuoteType.QURAN_VERSE;
  const isHadith = quote.type === QuoteType.HADITH;
  const isAthar = Boolean(quote.isAthar);
  const type = TYPE[quote.type];
  const typeLabel = t(`quoteCard.type.${isAthar ? 'athar' : type.key}`);
  const grade = isHadith && !isAthar ? quote.hadith?.grade : null;

  const shareLabels: QuoteShareLabels = {
    atharNarrated: (speaker) => t('share.atharNarrated', { speaker }),
    grade: { SAHIH: t('grade.SAHIH'), HASAN: t('grade.HASAN'), DAIF: t('grade.DAIF'), MAWDU: t('grade.MAWDU') },
  };
  const speakerLine = atharSpeakerLine(quote, shareLabels);
  // The source badge already names the book and number: the line never repeats it (owner round 7, B4).
  const gradeLine = gradeCitationLine(quote, arabicUI ? 'ar' : 'en', { besideSource: quote.hadith?.reference, collectorInBadge: true });
  const sourceName = arabicUI ? quote.source.nameAr ?? quote.source.name : quote.source.name || quote.source.nameAr;
  const surahName = arabicUI ? quote.quran?.surahNameAr : quote.quran?.surahName || quote.quran?.surahNameAr;
  const hadithRef = quote.hadith?.reference?.trim() || null;
  // The original collector (Muslim 206) as a second capsule when the source capsule is another book (owner round 7, B4).
  const collectors = isHadith ? collectorReferences(quote, arabicUI ? 'ar' : 'en', [sourceName, hadithRef].filter(Boolean).join(' ')) : [];
  const narrator = arabicUI ? quote.hadith?.narratorAr : quote.hadith?.narrator || quote.hadith?.narratorAr;
  const showSourceInCapsule = Boolean(sourceName && !(hadithRef && sourceName && hadithRef.includes(sourceName)));
  const translation = arabicUI ? null : quote.translation?.text;
  const isWeak = grade === HadithGrade.DAIF;
  const handleOpenQuote = useCallback(() => router.push(`/quotes/${quote.id}`), [quote.id]);
  const handleOpenStudy = useCallback(
    () => router.push(linkId ? { pathname: '/quotes/study/[id]', params: { id: quote.id, linkId } } : `/quotes/study/${quote.id}`),
    [quote.id, linkId],
  );
  const [sharing, setSharing] = useState(false);
  // The «أثر» pill opens what an athar is and whose saying this one is (beta notes, 2026-12), and a weak hadith's pill
  // the scholars' method on it (owner, 2026-12-22), as on the website: in a panel over the card, so the text below it
  // stays where it is (owner round 8, Q2).
  const hasTypeNote = isWeak || hasAtharNote(quote, arabicUI);
  const typePill = useRef<View>(null);
  const [typeNoteOpen, setTypeNoteOpen] = useState(false);
  const handleToggleTypeNote = useCallback(() => setTypeNoteOpen((open) => !open), []);
  const handleCloseTypeNote = useCallback(() => setTypeNoteOpen(false), []);
  // Marks linked to an account are not shown or changed without its sign-in (a guest's own are).
  const access = usePracticeAccess();
  const showsRead = showRead && access === 'open';
  const read = usePracticeStore((s) => (showsRead ? (s.store.reads ?? []).some((m) => m.quoteId === quote.id.toLowerCase() && m.read) : false));
  const setStore = usePracticeStore((s) => s.setStore);
  const canMarkRead = showsRead && isQuoteId(quote.id);
  const handleToggleRead = useCallback(() => setStore((s) => setRead(s, quote.id, !read)), [setStore, quote.id, read]);
  const [measuredLines, setMeasuredLines] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const isLong = measuredLines.length > COLLAPSED_LINES;
  const isCollapsed = !detail && isLong && !expanded;
  const handleMeasure = useCallback(
    (e: NativeSyntheticEvent<TextLayoutEventData>) => {
      const lines = e.nativeEvent.lines.map((line) => line.text);
      setMeasuredLines((prev) => (prev.length === lines.length && prev.every((line, i) => line === lines[i]) ? prev : lines));
    },
    [],
  );
  const handleToggleExpanded = useCallback(() => setExpanded((value) => !value), []);
  const text = stripOuterQuotes(quote.textAr);
  const variant = isQuran ? 'quran' : 'reading';
  // Cut between words (round 9 ت-4): a verse ends on a whole word with no ellipsis, a hadith on a whole word and «…».
  const shownText = (isCollapsed && collapsedText(measuredLines, COLLAPSED_LINES, isQuran)) || text;
  const verseMarked = isQuran ? shownText : <QuotedVerseText text={shownText} quotedVerses={quote.quotedVerses} />;

  const body = (
    <>
      {/* Measures the whole text once (hidden), so the visible copy can be cut without a jump. */}
      {!detail ? (
        <Text
          variant={variant}
          textBreakStrategy="highQuality"
          onTextLayout={handleMeasure}
          style={styles.measure}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {verseMarked}
        </Text>
      ) : null}
      {/* Alignment follows the text itself (Arabic starts on the right in either app direction). */}
      <Text variant={variant} textBreakStrategy="highQuality" numberOfLines={isCollapsed ? COLLAPSED_LINES : undefined}>
        {verseMarked}
      </Text>
      {translation && !isCollapsed ? <Text variant="body">{translation}</Text> : null}
    </>
  );

  return (
    <View style={styles.card} accessibilityLabel={typeLabel}>
      <View style={styles.top}>
        <View style={styles.header}>
          <View style={styles.meta}>
            {/* Row 1 (owner round 7, B3): the type and, beside it, the grade — the word only. */}
            <View style={styles.capsuleRow}>
              {hasTypeNote ? (
                <Pressable
                  ref={typePill}
                  onPress={handleToggleTypeNote}
                  accessibilityRole="button"
                  accessibilityLabel={`${typeLabel}${t(isWeak ? 'quoteCard.weakNote.toggle' : 'quoteCard.atharNote.toggle')}`}
                  accessibilityState={{ expanded: typeNoteOpen }}
                  hitSlop={8}
                  style={({ pressed }) => [styles.typePill, styles.typePillQuiet, pressed && styles.typePillPressed]}
                >
                  <Icon icon={type.icon} size={14} tone="muted" />
                  <Text variant="caption" weight="medium" tone="muted">
                    {typeLabel}
                  </Text>
                  <Icon icon={typeNoteOpen ? ChevronUp : ChevronDown} size={14} tone="muted" />
                </Pressable>
              ) : (
                <View style={[styles.typePill, isAthar && styles.typePillQuiet]}>
                  <Icon icon={type.icon} size={14} tone={isAthar ? 'muted' : 'link'} />
                  <Text variant="caption" weight="medium" tone={isAthar ? 'muted' : 'link'}>
                    {typeLabel}
                  </Text>
                </View>
              )}
              {grade && grade !== HadithGrade.UNGRADED ? <GradeBadge grade={grade} /> : null}
            </View>

            {isHadith ? (
              <View style={{ alignItems: 'flex-start', gap: 6 }}>
                <View style={styles.capsuleRow}>
                  {showSourceInCapsule || hadithRef ? (
                    <View style={styles.capsule}>
                      {showSourceInCapsule ? (
                        <Text variant="caption" numberOfLines={1}>
                          {sourceName}
                        </Text>
                      ) : null}
                      {showSourceInCapsule && hadithRef ? <View style={styles.capsuleRule} /> : null}
                      {hadithRef ? (
                        <Text variant="caption" tone={showSourceInCapsule ? 'muted' : 'default'} numberOfLines={1} style={{ flexShrink: 1 }}>
                          {hadithRef}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                  {collectors.map((line) => (
                    <View key={line} style={styles.capsule}>
                      <Text variant="caption" numberOfLines={1} style={{ flexShrink: 1 }}>
                        {line}
                      </Text>
                    </View>
                  ))}
                </View>
                {narrator ? (
                  <Text variant="caption" tone="muted">
                    {`${t('quoteCard.narrator')}: ${narrator}`}
                  </Text>
                ) : null}
                {gradeLine && !isAthar ? (
                  <Text variant="caption" tone="muted" style={{ fontSize: 13 }}>
                    {gradeLine}
                  </Text>
                ) : null}
                {speakerLine ? (
                  <Text variant="caption" tone="muted">
                    {speakerLine}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {!isQuran && !isHadith ? (
              <Text variant="caption" tone="muted" style={{ fontSize: 13 }}>
                {sourceName ?? quote.book?.bookTitle ?? typeLabel}
              </Text>
            ) : null}
          </View>

          <View style={styles.actions}>
            {shareable && (isQuran || isHadith) ? (
              <IconButton icon={Share2} label={t('share.action')} onPress={() => setSharing(true)} />
            ) : null}
            {onToggleFavorite ? (
              <IconButton
                icon={isFavorite ? BookmarkCheck : Bookmark}
                label={isFavorite ? t('quoteCard.favoriteRemove') : t('quoteCard.favoriteAdd')}
                onPress={onToggleFavorite}
                active={isFavorite}
              />
            ) : null}
          </View>
        </View>
        {/* The surah (no «القرآن الكريم» beside «آية قرآنية», B8), the listen button and «تغيير القارئ» beside it. */}
        {isQuran && quote.quran ? (
          <View style={styles.capsuleRow}>
            {surahName || (quote.quran.surahNumber && quote.quran.ayahNumber) ? (
              <View style={styles.capsule}>
                {surahName ? (
                  <Text variant="caption" numberOfLines={1}>
                    {surahName}
                  </Text>
                ) : null}
                {quote.quran.surahNumber && quote.quran.ayahNumber ? (
                  <>
                    <View style={styles.capsuleRule} />
                    <Text variant="caption" tone="muted" style={{ writingDirection: 'ltr' }}>
                      {`${quote.quran.surahNumber}:${quote.quran.ayahNumber}`}
                    </Text>
                  </>
                ) : null}
              </View>
            ) : null}
            <VerseRecitation quote={quote} reciterOnLongPress />
          </View>
        ) : null}
      </View>

      {hasTypeNote ? (
        <Popover visible={typeNoteOpen} anchor={typePill} label={typeLabel} onClose={handleCloseTypeNote}>
          {isWeak ? <WeakHadithNote /> : <AtharNote quote={quote} />}
        </Popover>
      ) : null}

      {detail ? (
        <View style={styles.body}>{body}</View>
      ) : (
        <Pressable
          onPress={handleOpenQuote}
          accessibilityRole="link"
          accessibilityHint={t('quoteCard.open')}
          style={({ pressed }) => [styles.body, pressed && styles.bodyPressed]}
        >
          {body}
        </Pressable>
      )}
      {!detail && isLong ? (
        <Button
          variant="outline"
          size="sm"
          icon={expanded ? ChevronUp : ChevronDown}
          label={expanded ? t('quoteCard.showLess') : t('quoteCard.readFull')}
          onPress={handleToggleExpanded}
        />
      ) : null}

      {/* Owner round 7 (B5): «عرض التفسير» / «عرض الشرح» is the card's solid primary; «تعليم كمقروء» sits beside it as a
          clear bordered button of the same size (ButtonPair). */}
      {isQuran || isHadith ? (
        <ButtonPair
          primary={{ label: isQuran ? t('study.showTafsir') : t('study.showSharh'), onPress: handleOpenStudy, icon: BookMarked }}
          secondary={
            canMarkRead
              ? {
                  label: read ? t('reads.read') : t('reads.markAction'),
                  icon: read ? CheckCheck : Check,
                  onPress: handleToggleRead,
                  accessibilityLabel: read ? t('reads.markUnread') : t('reads.markRead'),
                  variant: 'outline',
                }
              : null
          }
        />
      ) : canMarkRead ? (
        <ButtonPair
          primary={{
            label: read ? t('reads.read') : t('reads.markAction'),
            icon: read ? CheckCheck : Check,
            onPress: handleToggleRead,
            accessibilityLabel: read ? t('reads.markUnread') : t('reads.markRead'),
            variant: 'outline',
          }}
        />
      ) : null}
      {shareable && sharing ? (
        <ShareSheet quote={quote} visible={sharing} onClose={() => setSharing(false)} showTranslation={Boolean(translation)} />
      ) : null}
    </View>
  );
}
