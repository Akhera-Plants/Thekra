import { IsOptional, IsString, MaxLength } from 'class-validator';

/** The site's route handler holds the refresh token (httpOnly cookie), not the access token; the app sends neither. */
export class LogoutDto {
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  refreshToken?: string;
}
