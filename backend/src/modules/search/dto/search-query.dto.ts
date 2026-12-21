import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { SEARCH_QUERY_MAX } from '../../../common/text/search-key.js';
import { SEARCH_TYPES, type TSearchType } from '../entities/search-hit.entity.js';

/** Opaque keyset cursor: base64url of `[tier, length, id]` (search.service.ts). */
const CURSOR_PATTERN = /^[A-Za-z0-9_-]{8,200}$/;

export class SearchQueryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(SEARCH_QUERY_MAX)
  q!: string;

  /** The filter chip. `all` returns a few topics of each kind with the first page of texts. */
  @IsOptional()
  @IsIn(SEARCH_TYPES)
  type?: TSearchType = 'all';

  /** The texts page after this one (`meta.nextCursor` of the previous page). */
  @IsOptional()
  @IsString()
  @Matches(CURSOR_PATTERN)
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  limit?: number = 20;

  @IsOptional()
  @IsIn(['ar', 'en'])
  lang?: 'ar' | 'en' = 'ar';
}
