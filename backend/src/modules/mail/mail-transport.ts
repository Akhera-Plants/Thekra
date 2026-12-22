import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { MailConfig } from './mail-config.js';

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** The provider answered that it will not send the message. Any other failure (a timeout, its own 5xx) may have sent it. */
export class MailRefusedError extends Error {}

/** The one door to an e-mail provider; changing provider means one new class here and its choice in MailModule. */
export abstract class MailTransport {
  abstract readonly enabled: boolean;
  /** Rejects when the provider did not accept the message. The error never holds the address or the content. */
  abstract send(message: MailMessage): Promise<void>;
}

const SENDER_NAME = 'ذكرى';
const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
/** Requests wait for the provider (a Vercel function may stop once it has answered), so it must not hang. */
const BREVO_TIMEOUT_MS = 5_000;

/** Brevo's transactional API (developers.brevo.com/reference/send-transac-email), by `fetch`: no SDK. */
export class BrevoMailTransport extends MailTransport {
  readonly enabled = true;

  constructor(private readonly config: Pick<MailConfig, 'apiKey' | 'from'>) {
    super();
  }

  async send(message: MailMessage): Promise<void> {
    const response = await fetch(BREVO_URL, {
      method: 'POST',
      headers: { 'api-key': this.config.apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: SENDER_NAME, email: this.config.from },
        to: [{ email: message.to }],
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
      }),
      signal: AbortSignal.timeout(BREVO_TIMEOUT_MS),
    });
    if (response.ok) return;
    // Only the provider's error code: its message can quote the address.
    const body = (await response.json().catch(() => null)) as { code?: unknown } | null;
    const code = typeof body?.code === 'string' ? body.code : 'no code';
    const reason = `Brevo answered ${response.status} (${code})`;
    throw response.status < 500 ? new MailRefusedError(reason) : new Error(reason);
  }
}

/** Development: one text and one HTML file per message, so the links can be followed without a provider. */
export class FileMailTransport extends MailTransport {
  readonly enabled = true;
  private count = 0;

  constructor(private readonly directory: string) {
    super();
  }

  async send(message: MailMessage): Promise<void> {
    await mkdir(this.directory, { recursive: true });
    const name = join(this.directory, `${Date.now()}-${++this.count}`);
    await writeFile(`${name}.html`, message.html);
    await writeFile(`${name}.txt`, `To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n`);
  }
}

export class DisabledMailTransport extends MailTransport {
  readonly enabled = false;

  send(): Promise<void> {
    return Promise.reject(new MailRefusedError('E-mail is not set up'));
  }
}
