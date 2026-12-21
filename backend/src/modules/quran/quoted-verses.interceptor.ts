import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { QuoteType } from '@prisma/client';
import { Observable, from, mergeMap } from 'rxjs';
import { type HadithTextHolder, QuotedVersesService } from './quoted-verses.service.js';

/** Deep enough for the nested lists (a sin's groups → their texts); deeper values are not API quotes. */
const MAX_DEPTH = 8;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

function isHadith(value: Record<string, unknown>): value is Record<string, unknown> & HadithTextHolder {
  return value.type === QuoteType.HADITH && typeof value.textAr === 'string';
}

/** Every hadith object (`type: 'HADITH'` with a `textAr`) anywhere in a response body. */
export function collectHadiths(value: unknown, found: HadithTextHolder[] = [], depth = 0): HadithTextHolder[] {
  if (depth > MAX_DEPTH) return found;
  if (Array.isArray(value)) {
    for (const item of value) collectHadiths(item, found, depth + 1);
    return found;
  }
  if (!isPlainObject(value)) return found;
  if (isHadith(value)) found.push(value);
  for (const child of Object.values(value)) {
    if (typeof child === 'object' && child !== null) collectHadiths(child, found, depth + 1);
  }
  return found;
}

/**
 * One place for every endpoint that returns hadith texts (lists, a text's page, search, favourites, the home reminder):
 * each hadith that quotes a verse leaves with `quotedVerses` (see {@link QuotedVersesService}).
 */
@Injectable()
export class QuotedVersesInterceptor implements NestInterceptor {
  constructor(private readonly quotedVerses: QuotedVersesService) {}

  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      mergeMap((body: unknown) => {
        const hadiths = collectHadiths(body);
        if (hadiths.length === 0) return [body];
        return from(this.quotedVerses.annotate(hadiths).then(() => body));
      }),
    );
  }
}
