import { describe, expect, it } from 'vitest';
import { accountEmail } from './account-emails.js';

const SITE = 'https://site.example.test';

describe('accountEmail', () => {
  it('puts the token after «#» only, on the Arabic page and the English one', () => {
    const { html, text } = accountEmail('reset', 'member@example.test', SITE, 'tok-123');
    for (const link of [`${SITE}/reset-password#token=tok-123`, `${SITE}/en/reset-password#token=tok-123`]) {
      expect(html).toContain(`href="${link}"`);
      expect(text).toContain(link);
    }
    expect(html).not.toContain('?token');
  });

  it('comes in Arabic first, right to left, then in English', () => {
    const { html } = accountEmail('verify', 'member@example.test', SITE, 't');
    expect(html).toContain('<html lang="ar" dir="rtl">');
    expect(html.indexOf('lang="ar" dir="rtl" style')).toBeLessThan(html.indexOf('lang="en" dir="ltr"'));
  });

  it('never shows the address, in the subject or the body', () => {
    for (const kind of ['verify', 'reset', 'passwordChanged', 'confirmNewEmail', 'emailChangeRequested', 'emailChanged'] as const) {
      const { subject, html, text } = accountEmail(kind, 'member@example.test', SITE, 't');
      expect(subject + html + text).not.toContain('member@example.test');
    }
  });
});
