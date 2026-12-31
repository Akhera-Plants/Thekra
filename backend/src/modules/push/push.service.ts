import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { applyServerChanges, emptyStore, parseNotificationPrefs, parseResolvedAnchorTimes, setMethodConfig, type Store } from '@thekra/practice-core';
import type { Prisma, PushSubscription } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationTextsService } from '../notification-texts/notification-texts.service.js';
import { practiceCatalog } from '../practice/practice-catalog.js';
import { PracticeMethodService } from '../practice/practice-method.service.js';
import { readPracticeChanges } from '../practice/practice-sync.js';
import { open, seal, sealKey } from './payload-seal.js';
import { PUSH_CONFIG } from './push.constants.js';
import type { PushConfig } from './push-config.js';
import { planPushes, sitePath, type PlannedPush, type PushLocale } from './push-planner.js';
import { isPushServiceEndpoint } from './push-endpoint.js';
import {
  DeliveryVerifier,
  PushScheduler,
  PushSender,
  type BrowserSubscription,
  type SendOutcome,
} from './push-transport.js';
import { isValidTimeZone } from './zoned-time.js';

/** Browsers per account; the oldest is dropped beyond this. */
export const MAX_SUBSCRIPTIONS_PER_USER = 10;
/** A reminder delivered later than this (scheduler retries, an outage) is dropped: it would only confuse. */
export const STALE_AFTER_MS = 30 * 60_000;
/** How long the push service keeps trying to reach a browser that is offline. */
export const PUSH_TTL_SECONDS = 60 * 60;
/** The daily refill stops here and leaves the rest to the next run (Vercel Hobby functions are short). */
export const REFILL_BUDGET_MS = 45_000;

export interface SubscribeInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  timeZone: string;
  locale: PushLocale;
  /** The browser's «التنبيهات» switches; absent keeps what is stored (or the defaults). */
  prefs?: object;
}

/** The stored switches of a browser: only the fields the server plans for, validated again (never the private moment). */
function storedPrefs(raw: object): Prisma.InputJsonObject {
  const all = parseNotificationPrefs(raw);
  const anchorTimes = parseResolvedAnchorTimes((raw as { anchorTimes?: unknown }).anchorTimes);
  return {
    ...(Object.keys(anchorTimes).length > 0 ? { anchorTimes } : {}),
    habits: all.habits,
    periodic: all.periodic,
    periodicTime: all.periodicTime,
    eveningNudge: all.eveningNudge,
    eveningTime: all.eveningTime,
    unloggedReminder: all.unloggedReminder,
    fridayReview: all.fridayReview,
    fridayTime: all.fridayTime,
    reviewDay: all.reviewDay,
    occasions: all.occasions,
    occasionTime: all.occasionTime,
    // Round 6 (C-19): the weekly strategy reminder, «نية اليوم», per-habit / per-act switches.
    strategies: all.strategies,
    strategyTime: all.strategyTime,
    strategyDay: all.strategyDay,
    intentionReminder: all.intentionReminder,
    intentionTime: all.intentionTime,
    // «أول وقتها» at a prayer's time (2026-12-19): on by default, rings only when the marks call for it.
    fardEarly: all.fardEarly,
    mutedPlans: all.mutedPlans,
    mutedActs: all.mutedActs,
  };
}

/** What the scheduler carries (sealed): enough to send without reading the database. */
interface SealedReminder {
  sub: string;
  to: BrowserSubscription;
  at: string;
  n: { title: string; body: string; url: string; tag: string };
}

function isSealedReminder(value: unknown): value is SealedReminder {
  const v = value as SealedReminder | null;
  return (
    typeof v?.sub === 'string' &&
    typeof v.at === 'string' &&
    typeof v.to?.endpoint === 'string' &&
    typeof v.to.keys?.p256dh === 'string' &&
    typeof v.to.keys.auth === 'string' &&
    typeof v.n?.title === 'string' &&
    typeof v.n.body === 'string' &&
    typeof v.n.url === 'string' &&
    typeof v.n.tag === 'string'
  );
}

/** Tries to cancel scheduled messages, and the wait before the next try (×1, ×2). */
const CANCEL_ATTEMPTS = 3;
const CANCEL_RETRY_MS = 250;

function disabled(): ServiceUnavailableException {
  return new ServiceUnavailableException({ code: 'PUSH_DISABLED', message: 'Web push is not configured on this server' });
}

/**
 * Web push (docs/plan/2026-10-web-push.md). Each browser's reminders for the next 48 hours are handed to the
 * scheduler with their send time; at that time the scheduler calls POST /v1/push/deliver, which sends the
 * notification without reading the database (so a free Neon database is not kept awake by a timer). The plan is
 * redone after every practice sync and once a day (GET /v1/push/refill); only what changed is cancelled or added.
 * Practice content and push endpoints are never logged.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private readonly key: Buffer | null;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PUSH_CONFIG) private readonly config: PushConfig,
    private readonly scheduler: PushScheduler,
    private readonly verifier: DeliveryVerifier,
    private readonly sender: PushSender,
    private readonly notificationTexts: NotificationTextsService,
    private readonly method: PracticeMethodService,
  ) {
    this.key = config.enabled ? sealKey(config.vapid.privateKey) : null;
  }

  publicConfig(): { enabled: boolean; publicKey: string | null } {
    return { enabled: this.config.enabled, publicKey: this.config.enabled ? this.config.vapid.publicKey : null };
  }

  async subscribe(userId: string, input: SubscribeInput, now = new Date()): Promise<{ id: string; scheduled: number }> {
    if (!this.config.enabled) throw disabled();
    if (!isValidTimeZone(input.timeZone)) {
      throw new BadRequestException({ code: 'PUSH_INVALID', message: 'Unknown time zone', details: { field: 'timeZone' } });
    }
    const existing = await this.prisma.pushSubscription.findUnique({ where: { endpoint: input.endpoint } });
    if (existing && existing.userId !== userId) {
      // The browser changed accounts; only that browser holds the keys, so knowing the endpoint is not enough (W1-9).
      if (existing.p256dh !== input.keys.p256dh || existing.auth !== input.keys.auth) {
        throw new ConflictException({ code: 'PUSH_ENDPOINT_TAKEN', message: 'This endpoint belongs to another browser' });
      }
      await this.remove(existing);
    }
    const fields = {
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      timeZone: input.timeZone,
      locale: input.locale,
      ...(input.prefs ? { prefs: storedPrefs(input.prefs) } : {}),
    };
    const sub = await this.prisma.pushSubscription.upsert({
      where: { endpoint: input.endpoint },
      create: { userId, endpoint: input.endpoint, ...fields },
      update: fields,
    });
    const all = await this.prisma.pushSubscription.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } });
    for (const old of all.slice(MAX_SUBSCRIPTIONS_PER_USER)) await this.remove(old);
    const store = await this.loadStore(userId, now);
    return { id: sub.id, scheduled: await this.replan(sub, store, now) };
  }

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    const sub = await this.prisma.pushSubscription.findUnique({ where: { endpoint } });
    if (!sub || sub.userId !== userId) return; // idempotent; never reveals another account's browser
    await this.remove(sub);
  }

  /** Sends one notification now, to check the browser receives them. */
  async sendTest(userId: string, endpoint: string, locale: PushLocale): Promise<void> {
    if (!this.config.enabled) throw disabled();
    const sub = await this.prisma.pushSubscription.findUnique({ where: { endpoint } });
    if (!sub || sub.userId !== userId) {
      throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND', message: 'Push subscription not found' });
    }
    const n =
      locale === 'ar'
        ? { title: 'ذكرى', body: 'التنبيهات تعمل على هذا المتصفح.', url: sitePath('ar', '/practice'), tag: 'test' }
        : { title: 'Thekra', body: 'Reminders work in this browser.', url: sitePath('en', '/practice'), tag: 'test' };
    const outcome = await this.sendTo(this.browserOf(sub), JSON.stringify(n));
    if (outcome === 'gone') {
      await this.remove(sub);
      throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND', message: 'The browser no longer accepts notifications' });
    }
  }

  /** Re-plans every browser of the user; never throws (a sync must not fail because of reminders). */
  async replanUser(userId: string, now = new Date()): Promise<void> {
    if (!this.config.enabled) return;
    try {
      const subs = await this.prisma.pushSubscription.findMany({ where: { userId } });
      if (subs.length === 0) return;
      const store = await this.loadStore(userId, now);
      for (const sub of subs) await this.replan(sub, store, now);
    } catch (error: unknown) {
      this.logger.warn(`push re-plan failed: ${error instanceof Error ? error.name : 'unknown error'}`);
    }
  }

  /** GET /v1/push/refill (the Vercel cron, or a manual run): the daily top-up behind the cron secret. */
  async refillAll(authorization: string | undefined, now = new Date()): Promise<{ users: number; complete: boolean }> {
    if (!this.config.enabled) throw disabled();
    if (authorization !== `Bearer ${this.config.cronSecret}`) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Cron secret required' });
    }
    return this.refillEveryone(now);
  }

  /**
   * The same daily top-up in-process, for a long-lived server (docs/deploy/MIGRATION_OFF_VERCEL.md §1.3). Where the
   * Vercel cron also runs, the second pass changes nothing: re-planning only cancels or adds what changed.
   */
  @Cron('17 1 * * *', { name: 'push-refill', timeZone: 'UTC' })
  async refillDaily(): Promise<void> {
    if (!this.config.enabled) return;
    try {
      const { users, complete } = await this.refillEveryone(new Date());
      this.logger.log(`push refill: ${users} accounts${complete ? '' : ' (stopped at the time budget)'}`);
    } catch (error: unknown) {
      this.logger.warn(`push refill failed: ${error instanceof Error ? error.name : 'unknown error'}`);
    }
  }

  /** Tops up every browser's next 48 hours. Returns how many accounts were done. */
  private async refillEveryone(now: Date): Promise<{ users: number; complete: boolean }> {
    const started = Date.now();
    let users = 0;
    let cursor: string | undefined;
    for (;;) {
      const page = await this.prisma.pushSubscription.findMany({
        where: cursor ? { userId: { gt: cursor } } : {},
        distinct: ['userId'],
        orderBy: { userId: 'asc' },
        select: { userId: true },
        take: 50,
      });
      if (page.length === 0) return { users, complete: true };
      for (const { userId } of page) {
        if (Date.now() - started > REFILL_BUDGET_MS) {
          this.logger.warn(`push refill stopped after ${users} accounts (time budget)`);
          return { users, complete: false };
        }
        await this.replanUser(userId, now);
        users += 1;
      }
      cursor = page[page.length - 1]!.userId;
    }
  }

  /** Before the account is deleted: cancel what is scheduled (the rows cascade with the user). */
  async forgetUser(userId: string): Promise<void> {
    if (!this.config.enabled) return;
    const rows = await this.prisma.pushReminder.findMany({ where: { subscription: { userId } }, select: { messageId: true } });
    await this.cancelQuietly(rows.map((row) => row.messageId));
  }

  /**
   * Every session was ended: no browser keeps receiving this account's reminders. One that is still signed in sends
   * its subscription again on its next visit (frontend web-push.ts).
   */
  async forgetBrowsers(userId: string): Promise<void> {
    await this.forgetUser(userId);
    await this.prisma.pushSubscription.deleteMany({ where: { userId } });
  }

  /** Called by the scheduler at a reminder's time. Verified, then sent; the database is read only if the browser is gone. */
  async deliver(signature: string | undefined, body: unknown, now = new Date()): Promise<{ outcome: string }> {
    if (!this.config.enabled || !this.key) throw disabled();
    if (typeof body !== 'string' || !(await this.verifier.verify(signature, body))) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Invalid delivery signature' });
    }
    const reminder = open(body, this.key);
    if (!isSealedReminder(reminder)) return { outcome: 'unreadable' }; // e.g. sealed before a VAPID key rotation
    if (now.getTime() - Date.parse(reminder.at) > STALE_AFTER_MS) return { outcome: 'stale' };
    const outcome = await this.sendTo(reminder.to, JSON.stringify(reminder.n));
    if (outcome === 'gone') {
      const sub = await this.prisma.pushSubscription.findUnique({ where: { id: reminder.sub } });
      if (sub) await this.remove(sub);
    }
    return { outcome };
  }

  /** A subscription saved before endpoints were checked (W1-2) and pointing elsewhere is never called: it counts as gone. */
  private async sendTo(to: BrowserSubscription, payload: string): Promise<SendOutcome> {
    if (!isPushServiceEndpoint(to.endpoint)) return 'gone';
    return this.sender.send(to, payload, PUSH_TTL_SECONDS);
  }

  private browserOf(sub: PushSubscription): BrowserSubscription {
    return { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } };
  }

  private async loadStore(userId: string, now: Date): Promise<Store> {
    return applyServerChanges(emptyStore(), await readPracticeChanges(this.prisma, userId, null, now));
  }

  /**
   * Brings one browser's scheduled reminders in line with the plan: cancels what is gone or changed, publishes
   * what is new, forgets what has fired. Returns how many are scheduled after it.
   */
  private async replan(sub: PushSubscription, store: Store, now: Date): Promise<number> {
    const copy = await this.notificationTexts.publicCopy();
    // The desk's numbers (`graceDays` decides when «يوم لم تسجّله» rings), as the apps read them.
    setMethodConfig((await this.method.current()).config);
    const planned = planPushes({
      store,
      habits: practiceCatalog().habits,
      occasions: practiceCatalog().occasions,
      timeZone: sub.timeZone,
      locale: sub.locale === 'en' ? 'en' : 'ar',
      prefs: parseNotificationPrefs(sub.prefs ?? null),
      anchorTimes: parseResolvedAnchorTimes((sub.prefs as { anchorTimes?: unknown } | null)?.anchorTimes),
      copy,
      now,
    });
    const wanted = new Map(planned.map((item) => [item.key, item]));
    const rows = await this.prisma.pushReminder.findMany({ where: { subscriptionId: sub.id } });
    const upcoming = rows.filter((row) => row.fireAt > now);
    const kept = new Set(upcoming.filter((row) => wanted.get(row.key)?.digest === row.digest).map((row) => row.key));
    const cancelled = upcoming.filter((row) => !kept.has(row.key));
    const added = planned.filter((item) => !kept.has(item.key));

    await this.cancelQuietly(cancelled.map((row) => row.messageId));
    const dropped = [...cancelled, ...rows.filter((row) => row.fireAt <= now)].map((row) => row.id);
    if (dropped.length) await this.prisma.pushReminder.deleteMany({ where: { id: { in: dropped } } });
    if (added.length === 0) return kept.size;

    const messageIds = await this.scheduler.schedule(
      added.map((item) => ({ body: seal(this.sealed(sub, item), this.key!), notBefore: item.fireAt })),
    );
    try {
      await this.prisma.pushReminder.createMany({
        data: added.map((item, i) => ({
          subscriptionId: sub.id,
          key: item.key,
          digest: item.digest,
          fireAt: item.fireAt,
          messageId: messageIds[i]!,
        })),
      });
    } catch (error: unknown) {
      // Another re-plan of the same browser won the race: withdraw ours so nothing fires twice.
      await this.cancelQuietly(messageIds);
      throw error;
    }
    return kept.size + added.length;
  }

  private sealed(sub: PushSubscription, item: PlannedPush): SealedReminder {
    return {
      sub: sub.id,
      to: this.browserOf(sub),
      at: item.fireAt.toISOString(),
      n: { title: item.title, body: item.body, url: item.url, tag: item.tag },
    };
  }

  private async remove(sub: PushSubscription): Promise<void> {
    const rows = await this.prisma.pushReminder.findMany({ where: { subscriptionId: sub.id }, select: { messageId: true } });
    await this.cancelQuietly(rows.map((row) => row.messageId));
    await this.prisma.pushSubscription.deleteMany({ where: { id: sub.id } });
  }

  /**
   * Cancels scheduled messages, trying {@link CANCEL_ATTEMPTS} times: delivery never reads the database, so a message
   * left scheduled for a removed browser would still be sent. Never throws (the caller's change must not fail).
   */
  private async cancelQuietly(messageIds: string[]): Promise<void> {
    if (messageIds.length === 0) return;
    for (let attempt = 1; attempt <= CANCEL_ATTEMPTS; attempt += 1) {
      try {
        await this.scheduler.cancel(messageIds);
        return;
      } catch (error: unknown) {
        if (attempt === CANCEL_ATTEMPTS) {
          this.logger.warn(`push cancel failed for ${messageIds.length} messages: ${error instanceof Error ? error.name : 'unknown error'}`);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, CANCEL_RETRY_MS * attempt));
      }
    }
  }
}
