import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/** A link's token, posted after a press on the page (mail scanners open links, so opening one never acts). */
export class LinkTokenDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  token!: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

/** Same password rule as RegisterDto. */
export class ResetPasswordDto extends LinkTokenDto {
  @IsString()
  @MinLength(10)
  @MaxLength(128)
  newPassword!: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(128)
  newPassword!: string;
}

export class ChangeEmailDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword!: string;

  @IsEmail()
  @MaxLength(254)
  newEmail!: string;
}
