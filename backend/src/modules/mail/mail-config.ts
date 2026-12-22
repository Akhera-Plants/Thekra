import { isEmail } from 'class-validator';
import type { ConfigService } from '@nestjs/config';

/** Account e-mail settings. Off until every variable is set; nothing else in the API depends on it. */
export interface MailConfig {
  /** `file`: development without a provider, each message is written to `backend/.dev-mail/` (git-ignored). */
  mode: 'off' | 'brevo' | 'file';
  /** Names of the variables that are missing or malformed, never their values. */
  missing: string[];
  apiKey: string;
  from: string;
  /** Origin of the site the links open. Never taken from a request header. */
  siteUrl: string;
}

export const MAIL_VARIABLES = ['BREVO_API_KEY', 'EMAIL_FROM', 'EMAIL_SITE_URL'] as const;
const DEV_SITE_URL = 'http://localhost:3000';

function siteOrigin(raw: string, production: boolean): string {
  try {
    const url = new URL(raw);
    const allowed = url.protocol === 'https:' || (!production && url.protocol === 'http:');
    return allowed ? url.origin : '';
  } catch {
    return '';
  }
}

export function readMailConfig(config: Pick<ConfigService, 'get'>): MailConfig {
  const value = (name: string) => config.get<string>(name)?.trim() ?? '';
  const environment = value('NODE_ENV');
  const from = value('EMAIL_FROM');
  const siteUrl = siteOrigin(value('EMAIL_SITE_URL'), environment === 'production');
  const usable: Record<(typeof MAIL_VARIABLES)[number], boolean> = {
    BREVO_API_KEY: value('BREVO_API_KEY') !== '',
    EMAIL_FROM: isEmail(from),
    EMAIL_SITE_URL: siteUrl !== '',
  };
  const missing = MAIL_VARIABLES.filter((name) => !usable[name]);
  const settings = { missing, apiKey: value('BREVO_API_KEY'), from, siteUrl };
  if (missing.length === 0) return { mode: 'brevo', ...settings };
  if (environment === 'development' && !usable.BREVO_API_KEY) return { mode: 'file', ...settings, siteUrl: siteUrl || DEV_SITE_URL };
  return { mode: 'off', ...settings };
}
