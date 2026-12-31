import { Injectable, Logger } from '@nestjs/common';
import { QuoteType } from '@prisma/client';
import {
  buildQuranIndex,
  findQuotedVerses,
  mayQuoteVerse,
  type QuranSkeletonIndex,
} from '../../common/text/quoted-verses.js';
import { PrismaService } from '../../prisma/prisma.service.js';

/** After a failed load, the next response tries again only after this long. */
const RETRY_AFTER_MS = 60_000;

/** A hadith as it leaves the API: the field this service fills sits beside its stored text. */
export interface HadithTextHolder {
  textAr: string;
  quotedVerses?: string[];
}

/**
 * Marks the verses a hadith quotes, for the reader to draw between ﴿ ﴾ (beta note: «…اقرؤوا فلا نقيم لهم يوم القيامة
 * وزنا» read as the Prophet's words). The mushaf is loaded from our own Quran rows the first time a hadith may quote a
 * verse, then kept for the life of the instance. Nothing is written back: `textAr` stays as stored.
 */
@Injectable()
export class QuotedVersesService {
  private readonly logger = new Logger(QuotedVersesService.name);
  private index: Promise<QuranSkeletonIndex> | null = null;
  private failedAt = 0;

  constructor(private readonly prisma: PrismaService) {}

  /** Fills `quotedVerses` on each hadith that quotes a verse. Never throws: a failed load leaves the texts as they are. */
  async annotate(hadiths: readonly HadithTextHolder[]): Promise<void> {
    const candidates = hadiths.filter((hadith) => mayQuoteVerse(hadith.textAr));
    if (candidates.length === 0) return;
    const index = await this.loadIndex();
    if (!index) return;
    for (const hadith of candidates) {
      const verses = findQuotedVerses(hadith.textAr, index);
      if (verses.length > 0) hadith.quotedVerses = verses;
    }
  }

  private async loadIndex(): Promise<QuranSkeletonIndex | null> {
    if (!this.index) {
      if (Date.now() - this.failedAt < RETRY_AFTER_MS) return null;
      this.index = this.prisma.quote
        .findMany({
          where: { type: QuoteType.QURAN_VERSE, surahNumber: { not: null }, ayahNumber: { not: null } },
          select: { surahNumber: true, ayahNumber: true, textAr: true },
        })
        .then((rows) =>
          buildQuranIndex(
            rows.map((row) => ({ surahNumber: row.surahNumber ?? 0, ayahNumber: row.ayahNumber ?? 0, textAr: row.textAr })),
          ),
        );
    }
    try {
      return await this.index;
    } catch (error) {
      this.logger.warn(`Quran index load failed: ${error instanceof Error ? error.message : String(error)}`);
      this.index = null;
      this.failedAt = Date.now();
      return null;
    }
  }
}
