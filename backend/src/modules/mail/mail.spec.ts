import { afterEach, describe, expect, it, vi } from 'vitest';
import { readMailConfig } from './mail-config.js';
import { BrevoMailTransport, MailRefusedError } from './mail-transport.js';

const FULL = { BREVO_API_KEY: 'key-1', EMAIL_FROM: 'owner@example.test', EMAIL_SITE_URL: 'https://site.example.test/' };
const read = (env: Record<string, string>) => readMailConfig({ get: ((name: string) => env[name]) as never });

describe('readMailConfig', () => {
  it('is on with every variable, and keeps only the origin of the site', () => {
    expect(read({ ...FULL, NODE_ENV: 'production' })).toMatchObject({ mode: 'brevo', siteUrl: 'https://site.example.test', missing: [] });
  });

  it('is off, naming what is missing or malformed, when the setup is partial', () => {
    expect(read({ NODE_ENV: 'production' })).toMatchObject({ mode: 'off', missing: ['BREVO_API_KEY', 'EMAIL_FROM', 'EMAIL_SITE_URL'] });
    expect(read({ ...FULL, NODE_ENV: 'production', EMAIL_FROM: 'not an address' }).missing).toEqual(['EMAIL_FROM']);
    expect(read({ ...FULL, NODE_ENV: 'production', EMAIL_SITE_URL: 'http://site.example.test' })).toMatchObject({ mode: 'off', missing: ['EMAIL_SITE_URL'] });
  });

  it('writes files in development without a provider, and never elsewhere', () => {
    expect(read({ NODE_ENV: 'development' })).toMatchObject({ mode: 'file', siteUrl: 'http://localhost:3000' });
    expect(read({ NODE_ENV: 'test' }).mode).toBe('off');
  });
});

describe('BrevoMailTransport', () => {
  const message = { to: 'member@example.test', subject: 's', html: '<p>h</p>', text: 't' };
  afterEach(() => vi.unstubAllGlobals());

  it('posts the message with the key in the header', async () => {
    const fetchMock = vi.fn(async () => new Response('{"messageId":"1"}', { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    await new BrevoMailTransport({ apiKey: 'key-1', from: 'owner@example.test' }).send(message);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect((init.headers as Record<string, string>)['api-key']).toBe('key-1');
    expect(JSON.parse(init.body as string)).toEqual({
      sender: { name: 'ذكرى', email: 'owner@example.test' },
      to: [{ email: 'member@example.test' }],
      subject: 's',
      htmlContent: '<p>h</p>',
      textContent: 't',
    });
  });

  it('fails with the status and code only: the provider’s message can quote the address', async () => {
    vi.stubGlobal('fetch', async () => new Response('{"code":"invalid_parameter","message":"member@example.test is not valid"}', { status: 400 }));
    const error = (await new BrevoMailTransport({ apiKey: 'key-1', from: 'owner@example.test' }).send(message).catch((e: unknown) => e)) as Error;
    expect(error.message).toBe('Brevo answered 400 (invalid_parameter)');
    expect(error).toBeInstanceOf(MailRefusedError);
  });

  it('does not call its own failure a refusal: the message may have gone out', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 502 }));
    const error = await new BrevoMailTransport({ apiKey: 'key-1', from: 'owner@example.test' }).send(message).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(MailRefusedError);
  });
});
