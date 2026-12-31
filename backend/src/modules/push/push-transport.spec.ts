import webpush from 'web-push';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PushConfig } from './push-config.js';
import { PushSendError, WebPushSender } from './push-transport.js';

const config = { vapid: { subject: 'mailto:t@thekra.test', publicKey: 'pub', privateKey: 'priv' } } as PushConfig;
const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/secret-token', keys: { p256dh: 'k', auth: 'a' } };

describe('WebPushSender', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rethrows a push service failure without the endpoint', async () => {
    vi.spyOn(webpush, 'sendNotification').mockRejectedValue(
      new webpush.WebPushError('Received unexpected response code', 500, {}, 'oops', subscription.endpoint),
    );
    const error = await new WebPushSender(config).send(subscription, '{}', 60).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PushSendError);
    expect((error as PushSendError).statusCode).toBe(500);
    expect(JSON.stringify(error)).not.toContain('secret-token');
    expect(Object.values(error as object).join(' ')).not.toContain('secret-token');
  });

  it('reports a dropped subscription as gone', async () => {
    vi.spyOn(webpush, 'sendNotification').mockRejectedValue(
      new webpush.WebPushError('Gone', 410, {}, '', subscription.endpoint),
    );
    await expect(new WebPushSender(config).send(subscription, '{}', 60)).resolves.toBe('gone');
  });
});
