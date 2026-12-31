/** Account safety (backend auth/account-security.controller.ts): the address, the password and the signed-in devices. */
import { apiGet, apiPost } from '@/lib/api-client';

const NO_LANG = { skipLang: true } as object;
/** The API waits for the e-mail provider, up to twice in one request. */
const MAIL_CONFIG = { ...NO_LANG, timeout: 20_000 };

export interface AccountSecurityDto {
  emailEnabled: boolean;
  email: string;
  emailVerified: boolean;
  /** An address asked for and not confirmed yet. */
  pendingEmail: string | null;
  sessions: { lastUsedAt: string; current: boolean }[];
}

export async function getAuthConfig(): Promise<{ emailEnabled: boolean }> {
  return (await apiGet<{ emailEnabled: boolean }>('/auth/config', NO_LANG)).data;
}

export async function getAccountSecurity(): Promise<AccountSecurityDto> {
  return (await apiGet<AccountSecurityDto>('/auth/security', NO_LANG)).data;
}

export async function requestPasswordReset(email: string): Promise<void> {
  await apiPost('/auth/password/forgot', { email }, MAIL_CONFIG);
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await apiPost('/auth/password/reset', { token, newPassword }, MAIL_CONFIG);
}

/** Through this app's route handler, which keeps the new refresh token in the httpOnly cookie. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<{ accessToken: string }> {
  const config = { ...MAIL_CONFIG, baseURL: '/api/auth' };
  return (await apiPost<{ accessToken: string }>('/password', { currentPassword, newPassword }, config)).data;
}

export async function sendEmailVerification(): Promise<void> {
  await apiPost('/auth/email/verification', {}, MAIL_CONFIG);
}

export async function confirmEmail(token: string): Promise<{ email: string; changed: boolean }> {
  return (await apiPost<{ email: string; changed: boolean }>('/auth/email/confirm', { token }, MAIL_CONFIG)).data;
}

export async function requestEmailChange(currentPassword: string, newEmail: string): Promise<void> {
  await apiPost('/auth/email/change', { currentPassword, newEmail }, MAIL_CONFIG);
}

/** «لم أكن أنا». Answers with the token that chooses the new password. */
export async function restoreEmail(token: string): Promise<{ resetToken: string }> {
  return (await apiPost<{ resetToken: string }>('/auth/email/restore', { token }, MAIL_CONFIG)).data;
}

export async function endOtherSessions(): Promise<void> {
  await apiPost('/auth/sessions/end-others', {}, NO_LANG);
}
