import { apiPost } from '../api-client';
import type { AccountSecurityDto, AuthTokensDto, LoginDto, RegisterDto, UserDto } from '../types/api';
import { apiGet } from '../api-client';

// ── Fetchers ──────────────────────────────────────────────────────────────────

export async function loginUser(dto: LoginDto): Promise<AuthTokensDto> {
  const res = await apiPost<AuthTokensDto>('/auth/login', dto, {
    // skipLang: don't append ?lang to auth calls
    // @ts-expect-error — skipLang is a custom flag read by the interceptor
    skipLang: true,
  });
  return res.data;
}

export async function registerUser(dto: RegisterDto): Promise<AuthTokensDto> {
  const res = await apiPost<AuthTokensDto>('/auth/register', dto, {
    // @ts-expect-error — skipLang is a custom flag read by the interceptor
    skipLang: true,
  });
  return res.data;
}

export async function fetchMe(): Promise<UserDto> {
  const res = await apiGet<UserDto>('/auth/me', {
    // @ts-expect-error — skipLang is a custom flag read by the interceptor
    skipLang: true,
  });
  return res.data;
}

export async function logoutUser(): Promise<void> {
  try {
    await apiPost('/auth/logout', undefined, {
      // @ts-expect-error — skipLang is a custom flag read by the interceptor
      skipLang: true,
    });
  } catch {
    // Ignore logout errors — clear local state regardless
  }
}

// ── Account safety (backend auth/account-security.controller.ts) ─────────────
// The links in the messages open the website, so confirming, resetting and «لم أكن أنا» have no call here.

const NO_LANG = { skipLang: true } as object;
/** The API waits for the e-mail provider, up to twice in one request. */
const MAIL_CONFIG = { ...NO_LANG, timeout: 20_000 };

export async function fetchAuthConfig(): Promise<{ emailEnabled: boolean }> {
  return (await apiGet<{ emailEnabled: boolean }>('/auth/config', NO_LANG)).data;
}

export async function fetchAccountSecurity(): Promise<AccountSecurityDto> {
  return (await apiGet<AccountSecurityDto>('/auth/security', NO_LANG)).data;
}

export async function requestPasswordReset(email: string): Promise<void> {
  await apiPost('/auth/password/forgot', { email }, MAIL_CONFIG);
}

/** Ends every session; the answer is this device's new one. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<{ accessToken: string; refreshToken: string }> {
  return (await apiPost<{ accessToken: string; refreshToken: string }>('/auth/password/change', { currentPassword, newPassword }, MAIL_CONFIG)).data;
}

export async function sendEmailVerification(): Promise<void> {
  await apiPost('/auth/email/verification', {}, MAIL_CONFIG);
}

export async function requestEmailChange(currentPassword: string, newEmail: string): Promise<void> {
  await apiPost('/auth/email/change', { currentPassword, newEmail }, MAIL_CONFIG);
}

export async function endOtherSessions(): Promise<void> {
  await apiPost('/auth/sessions/end-others', {}, NO_LANG);
}
