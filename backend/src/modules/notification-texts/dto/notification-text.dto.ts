import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { NOTIFICATION_BODY_MAX, NOTIFICATION_KINDS, NOTIFICATION_TITLE_MAX, type NotificationKind } from '@thekra/practice-core';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** Control characters and bidi overrides are refused in text every user sees. */
const SAFE_TEXT = /^[^\p{Cc}‪-‮⁦-⁩]+$/u;
/** Room for `{quote}` before it is written out; the service checks the written-out length. */
const TEMPLATE_MAX = NOTIFICATION_BODY_MAX;

/** An excerpt of a public verse or hadith, letter for letter (the service checks it against the stored text). */
export class NotificationQuoteDto {
  @IsUUID()
  id!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(TEMPLATE_MAX)
  @Matches(SAFE_TEXT)
  excerpt!: string;
}

/**
 * The words of one text. Only the fields the kind allows may be sent, in both languages (practice-core
 * NOTIFICATION_TEXT_RULES); the service refuses the rest with the problem of each field.
 */
export class NotificationWordsDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(NOTIFICATION_TITLE_MAX)
  @Matches(SAFE_TEXT)
  titleAr?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(TEMPLATE_MAX)
  @Matches(SAFE_TEXT)
  bodyAr?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(NOTIFICATION_TITLE_MAX)
  @Matches(SAFE_TEXT)
  titleEn?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(TEMPLATE_MAX)
  @Matches(SAFE_TEXT)
  bodyEn?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationQuoteDto)
  quote?: NotificationQuoteDto;
}

/** POST /admin/notification-texts. `approve`: the owner approves it in the same step. */
export class CreateNotificationTextDto {
  @IsIn(NOTIFICATION_KINDS)
  kind!: NotificationKind;

  @ValidateNested()
  @Type(() => NotificationWordsDto)
  words!: NotificationWordsDto;

  @IsOptional()
  @IsBoolean()
  approve?: boolean;
}

/** PATCH /admin/notification-texts/:id: new draft words. */
export class UpdateNotificationDraftDto {
  @ValidateNested()
  @Type(() => NotificationWordsDto)
  words!: NotificationWordsDto;
}

/** PUT /admin/notification-texts/kinds/:kind. */
export class SetNotificationKindDto {
  @IsBoolean()
  enabled!: boolean;
}
