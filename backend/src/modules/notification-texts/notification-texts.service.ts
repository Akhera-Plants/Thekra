import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma, QuoteType, type NotificationText } from '@prisma/client';
import {
  NOTIFICATION_BODY_MAX,
  NOTIFICATION_KINDS,
  NOTIFICATION_TEXT_RULES,
  NOTIFICATION_TEXTS_PER_KIND,
  fillNotificationText,
  notificationTextProblems,
  type NotificationCopy,
  type NotificationCopyText,
  type NotificationKind,
  type NotificationTextField,
  type NotificationTextRule,
} from '@thekra/practice-core';
import { PrismaService } from '../../prisma/prisma.service.js';
import { eligibleQuoteClause } from '../reminder-sets/reminder-set-rules.js';
import type { NotificationWordsDto } from './dto/notification-text.dto.js';
import { defaultWords, EXCERPT_SUGGESTIONS, type DefaultWords } from './notification-defaults.js';

/** What `NotificationText.live` / `.draft` hold. */
export interface StoredWords {
  titleAr?: string;
  bodyAr?: string;
  titleEn?: string;
  bodyEn?: string;
  quote?: { id: string; excerpt: string };
}

interface QuoteRow {
  id: string;
  type: QuoteType;
  textAr: string;
  surahNameAr: string | null;
  ayahNumber: number | null;
}

/** One kind on the desk: its switch, rule, built-in words and texts (the quote of each written out for the preview). */
export interface AdminKindDto {
  kind: NotificationKind;
  enabled: boolean;
  rule: NotificationTextRule;
  defaults: DefaultWords;
  texts: AdminTextDto[];
}

export interface AdminTextDto {
  id: string;
  live: StoredWords | null;
  draft: StoredWords | null;
  /** `{quote}` written out, for the preview; null when the attached text is no longer public or no longer holds it. */
  liveQuote: string | null;
  draftQuote: string | null;
  approvedAt: Date | null;
  updatedAt: Date;
}

export interface ExcerptSuggestionDto {
  kind: NotificationKind;
  quote: { id: string; excerpt: string };
  /** `{quote}` written out. */
  rendered: string;
}

const COPY_TTL_MS = 60_000;
const FIELDS: readonly NotificationTextField[] = ['title', 'body'];

const notFound = () => new NotFoundException({ code: 'RESOURCE_NOT_FOUND', message: 'Notification text not found' });
const invalid = (message: string, problems: Record<string, string[]> = {}) =>
  new UnprocessableEntityException({ code: 'NOTIFICATION_TEXT_INVALID', message, problems });

function isKind(kind: string): kind is NotificationKind {
  return (NOTIFICATION_KINDS as readonly string[]).includes(kind);
}

function asWords(json: Prisma.JsonValue | null): StoredWords | null {
  return json && typeof json === 'object' && !Array.isArray(json) ? (json as StoredWords) : null;
}

const key = (field: NotificationTextField, locale: 'ar' | 'en') => `${field}${locale === 'ar' ? 'Ar' : 'En'}` as const;

/** `{quote}` as a notification shows it: a verse in its brackets with sura and number, a hadith in quotation marks. */
export function renderQuote(quote: QuoteRow, excerpt: string): string {
  if (quote.type === QuoteType.QURAN_VERSE && quote.surahNameAr && quote.ayahNumber) return `﴿${excerpt}﴾ [${quote.surahNameAr}: ${quote.ayahNumber}]`;
  return `«${excerpt}»`;
}

/** Words `from`…`to` (0-based, inclusive) of a text, cut from the text itself so the excerpt is letter for letter. */
export function excerptOf(text: string, from: number, to: number): string | null {
  const words = [...text.matchAll(/\S+/g)];
  const first = words[from];
  const last = words[to];
  if (!first || !last || to < from) return null;
  return text.slice(first.index, (last.index as number) + last[0].length);
}

/**
 * «مراجعة التنبيهات» (owner, 2026-12-21). A text is written as a draft, and only `live` words (approved by the owner)
 * are served; approving moves the draft into `live`, so an edit waits while the approved words keep going out. With no
 * approved text a kind keeps the senders' built-in words. A kind switched off is planned by no sender.
 */
@Injectable()
export class NotificationTextsService {
  private cached: { at: number; copy: NotificationCopy } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /** The approved words and the stopped kinds (GET /notification-texts, the web push planner). Cached a minute. */
  async publicCopy(now = Date.now()): Promise<NotificationCopy> {
    if (this.cached && now - this.cached.at < COPY_TTL_MS) return this.cached.copy;
    const [switches, rows] = await Promise.all([
      this.prisma.notificationKindSwitch.findMany({ where: { enabled: false } }),
      this.prisma.notificationText.findMany({ where: { live: { not: Prisma.DbNull } }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    ]);
    const quotes = await this.quotesOf(rows.map((row) => asWords(row.live)));
    const texts: NotificationCopy['texts'] = {};
    for (const row of rows) {
      const live = asWords(row.live);
      if (!isKind(row.kind) || !live) continue;
      const served = this.served(row.id, row.kind, live, quotes);
      if (!served) continue;
      const list = (texts[row.kind] ??= []);
      if (list.length < NOTIFICATION_TEXTS_PER_KIND) list.push(served);
    }
    const copy: NotificationCopy = { disabled: switches.map((s) => s.kind).filter(isKind), texts };
    this.cached = { at: now, copy };
    return copy;
  }

  // ── Desk ───────────────────────────────────────────────────────────────────

  async adminOverview(): Promise<{ kinds: AdminKindDto[]; suggestions: ExcerptSuggestionDto[] }> {
    const [switches, rows] = await Promise.all([
      this.prisma.notificationKindSwitch.findMany(),
      this.prisma.notificationText.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    ]);
    const quotes = await this.quotesOf(rows.flatMap((row) => [asWords(row.live), asWords(row.draft)]));
    const off = new Set(switches.filter((s) => !s.enabled).map((s) => s.kind));
    const kinds = NOTIFICATION_KINDS.map((kind) => ({
      kind,
      enabled: !off.has(kind),
      rule: NOTIFICATION_TEXT_RULES[kind],
      defaults: defaultWords(kind),
      texts: rows.filter((row) => row.kind === kind).map((row) => this.adminText(row, quotes)),
    }));
    return { kinds, suggestions: await this.suggestions() };
  }

  async setKindEnabled(kind: string, enabled: boolean): Promise<{ kind: NotificationKind; enabled: boolean }> {
    if (!isKind(kind)) throw notFound();
    await this.prisma.notificationKindSwitch.upsert({ where: { kind }, create: { kind, enabled }, update: { enabled } });
    this.cached = null;
    return { kind, enabled };
  }

  /** A new text of `kind`: a draft, or approved at once (`approve`, e.g. the built-in words approved as they are). */
  async create(kind: NotificationKind, words: NotificationWordsDto, approve = false): Promise<AdminTextDto> {
    const count = await this.prisma.notificationText.count({ where: { kind } });
    if (count >= NOTIFICATION_TEXTS_PER_KIND) throw invalid(`At most ${NOTIFICATION_TEXTS_PER_KIND} texts per kind`);
    const stored = await this.checked(kind, words);
    const row = await this.prisma.notificationText.create({
      data: {
        kind,
        sortOrder: count,
        ...(approve ? { live: stored as Prisma.InputJsonObject, approvedAt: new Date() } : { draft: stored as Prisma.InputJsonObject }),
      },
    });
    if (approve) this.cached = null;
    return this.adminText(row, await this.quotesOf([stored]));
  }

  /** New draft words; the approved words keep going out until the draft is approved. */
  async updateDraft(id: string, words: NotificationWordsDto): Promise<AdminTextDto> {
    const row = await this.row(id);
    const stored = await this.checked(row.kind as NotificationKind, words);
    const updated = await this.prisma.notificationText.update({ where: { id }, data: { draft: stored as Prisma.InputJsonObject } });
    return this.adminText(updated, await this.quotesOf([asWords(updated.live), stored]));
  }

  /** The draft becomes the served words. Checked again: the quote may have been hidden since it was written. */
  async approve(id: string): Promise<AdminTextDto> {
    const row = await this.row(id);
    const draft = asWords(row.draft);
    if (!draft) throw invalid('Nothing waits for approval');
    const stored = await this.checked(row.kind as NotificationKind, draft);
    const updated = await this.prisma.notificationText.update({
      where: { id },
      data: { live: stored as Prisma.InputJsonObject, draft: Prisma.DbNull, approvedAt: new Date() },
    });
    this.cached = null;
    return this.adminText(updated, await this.quotesOf([stored]));
  }

  /** Drops the draft; a text never approved goes with it. */
  async discardDraft(id: string): Promise<void> {
    const row = await this.row(id);
    if (row.live === null) await this.prisma.notificationText.delete({ where: { id } });
    else await this.prisma.notificationText.update({ where: { id }, data: { draft: Prisma.DbNull } });
  }

  async remove(id: string): Promise<void> {
    const { count } = await this.prisma.notificationText.deleteMany({ where: { id } });
    if (count === 0) throw notFound();
    this.cached = null;
  }

  private async row(id: string): Promise<NotificationText> {
    const row = await this.prisma.notificationText.findUnique({ where: { id } });
    if (!row || !isKind(row.kind)) throw notFound();
    return row;
  }

  /** The words as stored, or a 422 listing what each field breaks (practice-core `notificationTextProblems`). */
  private async checked(kind: NotificationKind, words: NotificationWordsDto): Promise<StoredWords> {
    const rule = NOTIFICATION_TEXT_RULES[kind];
    const problems: Record<string, string[]> = {};
    const out: StoredWords = {};
    let quote: QuoteRow | null = null;
    if (words.quote) {
      if (!rule.quote) problems.quote = ['quoteNotAllowed'];
      else {
        quote = (await this.quotesOf([{ quote: words.quote }])).get(words.quote.id) ?? null;
        if (!quote) problems.quote = ['quoteNotPublic'];
        else if (!quote.textAr.includes(words.quote.excerpt)) problems.quote = ['excerptNotInText'];
      }
    }
    for (const field of FIELDS) {
      for (const locale of ['ar', 'en'] as const) {
        const name = key(field, locale);
        const text = words[name];
        if (!rule.fields.includes(field)) {
          if (text !== undefined) problems[name] = ['fieldNotEditable'];
          continue;
        }
        const found = notificationTextProblems(kind, field, text ?? '', { hasQuote: locale === 'ar' && words.quote !== undefined });
        if (quote && found.length === 0 && field === 'body' && locale === 'ar') {
          const rendered = fillNotificationText(text ?? '', { quote: renderQuote(quote, words.quote!.excerpt) });
          if (rendered.length > NOTIFICATION_BODY_MAX) found.push('tooLong');
        }
        if (found.length > 0) problems[name] = found;
        else out[name] = text;
      }
    }
    if (Object.keys(problems).length > 0) throw invalid('The text breaks the rules of its kind', problems);
    if (words.quote && quote) out.quote = { id: words.quote.id, excerpt: words.quote.excerpt };
    return out;
  }

  /** Public quotes (published verses, sahih/hasan hadith: the same rule as «مجموعات التذكير») by id. */
  private async quotesOf(list: (StoredWords | null)[]): Promise<Map<string, QuoteRow>> {
    const ids = [...new Set(list.flatMap((w) => (w?.quote ? [w.quote.id] : [])))];
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.quote.findMany({
      where: eligibleQuoteClause(ids),
      select: { id: true, type: true, textAr: true, surahNameAr: true, ayahNumber: true },
    });
    return new Map(rows.map((row) => [row.id, row]));
  }

  /** `{quote}` written out, or null when the quote is gone or no longer holds the excerpt. */
  private quoteText(words: StoredWords | null, quotes: Map<string, QuoteRow>): string | null {
    if (!words?.quote) return null;
    const quote = quotes.get(words.quote.id);
    return quote && quote.textAr.includes(words.quote.excerpt) ? renderQuote(quote, words.quote.excerpt) : null;
  }

  /** Approved words as the API serves them; a text whose quote is no longer public is left out. */
  private served(id: string, kind: NotificationKind, live: StoredWords, quotes: Map<string, QuoteRow>): NotificationCopyText | null {
    const quote = this.quoteText(live, quotes);
    if (live.quote && quote === null) return null;
    const words = (locale: 'ar' | 'en') => {
      const out: Partial<Record<NotificationTextField, string>> = {};
      for (const field of NOTIFICATION_TEXT_RULES[kind].fields) {
        const text = live[key(field, locale)];
        if (text) out[field] = quote === null ? text : fillNotificationText(text, { quote });
      }
      return out;
    };
    return { id, ar: words('ar'), en: words('en') };
  }

  private adminText(row: NotificationText, quotes: Map<string, QuoteRow>): AdminTextDto {
    const live = asWords(row.live);
    const draft = asWords(row.draft);
    return {
      id: row.id,
      live,
      draft,
      liveQuote: this.quoteText(live, quotes),
      draftQuote: this.quoteText(draft, quotes),
      approvedAt: row.approvedAt,
      updatedAt: row.updatedAt,
    };
  }

  /** {@link EXCERPT_SUGGESTIONS} cut from today's public texts; one whose quote is not public is left out. */
  private async suggestions(): Promise<ExcerptSuggestionDto[]> {
    const quotes = await this.quotesOf(EXCERPT_SUGGESTIONS.map((s) => ({ quote: { id: s.quoteId, excerpt: '' } })));
    return EXCERPT_SUGGESTIONS.flatMap((s) => {
      const quote = quotes.get(s.quoteId);
      const excerpt = quote ? excerptOf(quote.textAr, s.from, s.to) : null;
      return quote && excerpt ? [{ kind: s.kind, quote: { id: quote.id, excerpt }, rendered: renderQuote(quote, excerpt) }] : [];
    });
  }
}
