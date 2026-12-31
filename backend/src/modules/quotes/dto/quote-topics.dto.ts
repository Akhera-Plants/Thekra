import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator';

/** practice-core `READS_MAX`: a member keeps at most this many read marks, so one request asks about all of them. */
export const QUOTE_TOPICS_MAX_IDS = 3000;
/** The largest valid body: each id is 36 characters with its quotes and comma, and a little room for the wrapper. */
export const QUOTE_TOPICS_MAX_BYTES = QUOTE_TOPICS_MAX_IDS * 39 + 1024;

export class QuoteTopicsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(QUOTE_TOPICS_MAX_IDS)
  @IsUUID('all', { each: true })
  ids!: string[];
}
