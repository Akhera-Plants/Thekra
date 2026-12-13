import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBase64,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const BETA_NOTE_KINDS = ['LOOK', 'WORDING', 'BUG', 'IDEA'] as const;
export const BETA_NOTE_STATUSES = ['NEW', 'IN_PROGRESS', 'DONE', 'DEFERRED'] as const;
export const BETA_NOTE_PLATFORMS = ['web', 'android', 'ios'] as const;
export const BETA_NOTE_IMAGE_TYPES = ['image/jpeg', 'image/webp', 'image/png'] as const;

export const BETA_NOTE_LIMITS = {
  body: 2000,
  path: 300,
  anchors: 10,
  selector: 600,
  anchorText: 200,
  /** Base64 of the screenshot; the client shrinks it below this (about 200 KB of image). */
  screenshotBase64: 280_000,
} as const;

/** Where a note points: a CSS selector and the element's text on the web, a screen point (0–1) in the app. */
export class BetaNoteAnchorDto {
  @IsOptional()
  @IsString()
  @MaxLength(BETA_NOTE_LIMITS.selector)
  selector?: string;

  @IsOptional()
  @IsString()
  @MaxLength(BETA_NOTE_LIMITS.anchorText)
  text?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  x?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  y?: number;
}

export class BetaNoteViewportDto {
  @IsInt()
  @Min(1)
  @Max(20_000)
  width!: number;

  @IsInt()
  @Min(1)
  @Max(20_000)
  height!: number;
}

/** The random key this browser or install keeps; it owns the notes written without an account. */
export class BetaNoteDeviceDto {
  @IsUUID()
  deviceKey!: string;
}

export class CreateBetaNoteDto extends BetaNoteDeviceDto {
  @IsIn(BETA_NOTE_PLATFORMS)
  platform!: (typeof BETA_NOTE_PLATFORMS)[number];

  @IsString()
  @MinLength(1)
  @MaxLength(BETA_NOTE_LIMITS.path)
  path!: string;

  @IsIn(BETA_NOTE_KINDS)
  kind!: (typeof BETA_NOTE_KINDS)[number];

  @IsString()
  @MaxLength(BETA_NOTE_LIMITS.body)
  body!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(BETA_NOTE_LIMITS.anchors)
  @ValidateNested({ each: true })
  @Type(() => BetaNoteAnchorDto)
  anchors!: BetaNoteAnchorDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => BetaNoteViewportDto)
  viewport?: BetaNoteViewportDto;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  appVersion?: string;
}

export class UpdateBetaNoteDto extends BetaNoteDeviceDto {
  @IsOptional()
  @IsIn(BETA_NOTE_KINDS)
  kind?: (typeof BETA_NOTE_KINDS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(BETA_NOTE_LIMITS.body)
  body?: string;
}

export class BetaNoteScreenshotDto extends BetaNoteDeviceDto {
  @IsIn(BETA_NOTE_IMAGE_TYPES)
  type!: (typeof BETA_NOTE_IMAGE_TYPES)[number];

  @IsBase64()
  @MaxLength(BETA_NOTE_LIMITS.screenshotBase64)
  image!: string;
}

export class MyBetaNotesQueryDto extends BetaNoteDeviceDto {
  @IsOptional()
  @IsString()
  @MaxLength(BETA_NOTE_LIMITS.path)
  path?: string;
}

export class AdminBetaNotesQueryDto {
  @IsOptional()
  @IsIn(BETA_NOTE_STATUSES)
  status?: (typeof BETA_NOTE_STATUSES)[number];

  @IsOptional()
  @IsIn(BETA_NOTE_PLATFORMS)
  platform?: (typeof BETA_NOTE_PLATFORMS)[number];

  @IsOptional()
  @IsIn(BETA_NOTE_KINDS)
  kind?: (typeof BETA_NOTE_KINDS)[number];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

export class AdminUpdateBetaNoteDto {
  @IsOptional()
  @IsIn(BETA_NOTE_STATUSES)
  status?: (typeof BETA_NOTE_STATUSES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(BETA_NOTE_LIMITS.body)
  ownerNote?: string;
}
