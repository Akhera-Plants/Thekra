/**
 * E2E spec for the account's safety cycle (round 10): confirming the address, a forgotten password, changing the
 * password or the address, «لم أكن أنا», and signing the other devices out. The e-mail provider is a fake that keeps
 * the messages; the database, guards and tokens are real.
 */

import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/config/configure-app.js';
import { ACCOUNT_TOKEN_TTL_MS } from '../src/modules/auth/account-token.store.js';
import { AccountMailer, DAILY_SHARES, HOUR_LIMIT_MS, type MailShareName } from '../src/modules/auth/account-mailer.js';
import { EVEN_ANSWER_MS } from '../src/modules/auth/account-security.service.js';
import { MAIL_CONFIG } from '../src/modules/mail/mail.constants.js';
import type { MailConfig } from '../src/modules/mail/mail-config.js';
import { MailRefusedError, MailTransport, type MailMessage } from '../src/modules/mail/mail-transport.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { truncateAll } from './helpers/reset-db.js';
import { closeTestApp, createTestApp } from './helpers/test-app.js';

const CONFIG: MailConfig = { mode: 'brevo', missing: [], apiKey: 'k', from: 'sender@example.test', siteUrl: 'https://site.example.test' };
const PASSWORD = 'first-password-1';
const NEW_PASSWORD = 'second-password-2';

class MemoryMail extends MailTransport {
  readonly enabled = true;
  sent: MailMessage[] = [];
  failing = false;
  async send(message: MailMessage): Promise<void> {
    if (this.failing) throw new Error('provider down');
    this.sent.push(message);
  }
  /** The token of the newest message to `to` that opens `path`. */
  token(to: string, path: string): string {
    const link = new RegExp(`${path}#token=([\\w-]+)`);
    const message = [...this.sent].reverse().find((m) => m.to === to && link.test(m.text));
    if (!message) throw new Error(`no message to ${to} for ${path}`);
    return link.exec(message.text)![1]!;
  }
}

interface Session {
  accessToken: string;
  refreshToken: string;
}

describe('Account security (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const mail = new MemoryMail();
  let count = 0;

  beforeAll(async () => {
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailTransport)
      .useValue(mail)
      .overrideProvider(MAIL_CONFIG)
      .useValue(CONFIG)
      .compile();
    app = fixture.createNestApplication<INestApplication<App>>();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await truncateAll(prisma);
  });
  afterAll(() => closeTestApp(app));
  beforeEach(() => {
    mail.sent = [];
    mail.failing = false;
  });

  const post = (path: string, body: object = {}, token?: string) => {
    const call = request(app.getHttpServer()).post(`/v1/auth/${path}`);
    return (token ? call.set('Authorization', `Bearer ${token}`) : call).send(body);
  };
  const security = (token: string) => request(app.getHttpServer()).get('/v1/auth/security').set('Authorization', `Bearer ${token}`);
  const newEmail = () => `member-${++count}@example.test`;

  async function register(email = newEmail()): Promise<Session & { email: string; id: string }> {
    const { body } = await post('register', { email, password: PASSWORD, displayName: 'عضو' }).expect(201);
    return { ...body.data, email, id: body.data.user.id };
  }
  const login = async (email: string, password = PASSWORD): Promise<Session> => (await post('login', { email, password }).expect(200)).body.data;
  /** Moves the account's earlier messages back in time, past the one-a-minute limit. */
  const passMinutes = (userId: string, minutes: number) =>
    prisma.$executeRaw`UPDATE "SentMail" SET "sentAt" = "sentAt" - make_interval(mins => ${minutes}::int) WHERE "userId" = ${userId}`;
  const code = (body: { error: { code: string } }) => body.error.code;

  describe('confirming the address', () => {
    it('sends a link after sign-up; pressing it confirms once', async () => {
      const member = await register();
      expect((await security(member.accessToken).expect(200)).body.data).toMatchObject({ emailEnabled: true, email: member.email, emailVerified: false });

      const token = mail.token(member.email, '/verify-email');
      expect((await post('email/confirm', { token }).expect(200)).body.data).toEqual({ email: member.email, changed: false });
      expect((await security(member.accessToken).expect(200)).body.data.emailVerified).toBe(true);
      expect(code((await post('email/confirm', { token }).expect(400)).body)).toBe('LINK_USED');
    });

    it('stores only the hash of the token', async () => {
      const member = await register();
      const token = mail.token(member.email, '/verify-email');
      const rows = await prisma.accountToken.findMany({ where: { userId: member.id } });
      expect(rows).toHaveLength(1);
      expect(JSON.stringify(rows)).not.toContain(token);
    });

    it('tells an expired, a replaced and an unknown link apart, and refuses a link of another purpose', async () => {
      const member = await register();
      const first = mail.token(member.email, '/verify-email');
      expect(code((await post('email/verification', {}, member.accessToken).expect(429)).body)).toBe('RATE_LIMIT_EXCEEDED');
      await passMinutes(member.id, 2);
      await post('email/verification', {}, member.accessToken).expect(204);
      expect(code((await post('email/confirm', { token: first }).expect(400)).body)).toBe('LINK_REPLACED');

      const second = mail.token(member.email, '/verify-email');
      expect(code((await post('password/reset', { token: second, newPassword: NEW_PASSWORD }).expect(400)).body)).toBe('LINK_INVALID');
      await prisma.accountToken.updateMany({ where: { userId: member.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
      expect(code((await post('email/confirm', { token: second }).expect(400)).body)).toBe('LINK_EXPIRED');
      expect(code((await post('email/confirm', { token: 'unknown' }).expect(400)).body)).toBe('LINK_INVALID');
    });

    it('creates the account even when the provider is down, and says so when asked again', async () => {
      mail.failing = true;
      const member = await register();
      await passMinutes(member.id, 2); // the provider may have sent it, so it counts
      expect(code((await post('email/verification', {}, member.accessToken).expect(503)).body)).toBe('EMAIL_NOT_SENT');
      mail.failing = false;
      await passMinutes(member.id, 2);
      await post('email/verification', {}, member.accessToken).expect(204);
    });
  });

  describe('a forgotten password', () => {
    it('answers the same, in about the same time, with or without an account', async () => {
      const member = await register();
      mail.sent = [];
      const timed = async (email: string) => {
        const start = Date.now();
        const res = await post('password/forgot', { email }).expect(204);
        return { ms: Date.now() - start, body: res.text };
      };
      const known = await timed(member.email.toUpperCase());
      const unknown = await timed('nobody@example.test');
      expect(known.body).toBe(unknown.body);
      for (const { ms } of [known, unknown]) expect(ms).toBeGreaterThanOrEqual(EVEN_ANSWER_MS - 20);
      expect(mail.sent.map((m) => m.to)).toEqual([member.email]);
    });

    it('sets the new password, ends every session at once, confirms the address and keeps the data', async () => {
      const member = await register();
      const thief = await login(member.email);
      await prisma.sinVault.create({ data: { userId: member.id, ciphertext: 'c', iv: 'i', salt: 's', kdf: 'pbkdf2-sha256', iterations: 600000 } });
      const vaultBefore = await prisma.sinVault.findUnique({ where: { userId: member.id } });

      await post('password/forgot', { email: member.email }).expect(204);
      const token = mail.token(member.email, '/reset-password');
      await post('password/reset', { token, newPassword: 'short' }).expect(400);
      await post('password/reset', { token, newPassword: NEW_PASSWORD }).expect(204);

      await security(thief.accessToken).expect(401); // at once, not when the access token expires
      await post('refresh', { refreshToken: thief.refreshToken }).expect(401);
      await post('refresh', { refreshToken: member.refreshToken }).expect(401);
      await post('login', { email: member.email, password: PASSWORD }).expect(401);
      const session = await login(member.email, NEW_PASSWORD);
      expect((await security(session.accessToken).expect(200)).body.data).toMatchObject({ emailVerified: true });
      expect(await prisma.sinVault.findUnique({ where: { userId: member.id } })).toEqual(vaultBefore);
      expect(mail.sent.at(-1)).toMatchObject({ to: member.email, subject: 'تغيّرت كلمة مرور حسابك في ذكرى' });
      expect(code((await post('password/reset', { token, newPassword: NEW_PASSWORD }).expect(400)).body)).toBe('LINK_USED');
    });

    it('refuses a refresh token from before the RefreshToken table once the sessions were ended', async () => {
      const member = await register();
      const legacy = app.get(JwtService).sign(
        { sub: member.id, email: member.email, role: 'USER', jti: randomUUID() },
        { secret: process.env['JWT_REFRESH_SECRET'] ?? 'thekra-refresh-secret-change-in-production', expiresIn: 3600 },
      );
      await post('password/forgot', { email: member.email }).expect(204);
      await post('password/reset', { token: mail.token(member.email, '/reset-password'), newPassword: NEW_PASSWORD }).expect(204);
      await post('refresh', { refreshToken: legacy }).expect(401);
    });

    it('lets one of two presses at once through', async () => {
      const member = await register();
      await post('password/forgot', { email: member.email }).expect(204);
      const token = mail.token(member.email, '/reset-password');
      const statuses = await Promise.all([NEW_PASSWORD, 'third-password-3'].map(async (newPassword) => (await post('password/reset', { token, newPassword })).status));
      expect(statuses.sort()).toEqual([204, 400]);
    });
  });

  describe('changing the password', () => {
    it('needs the current one, keeps this device in and signs the others out', async () => {
      const member = await register();
      const other = await login(member.email);
      expect(code((await post('password/change', { currentPassword: 'wrong', newPassword: NEW_PASSWORD }, member.accessToken).expect(401)).body)).toBe('INVALID_CREDENTIALS');

      const { body } = await post('password/change', { currentPassword: PASSWORD, newPassword: NEW_PASSWORD }, member.accessToken).expect(200);
      const overview = (await security(body.data.accessToken).expect(200)).body.data;
      expect(overview.sessions).toEqual([{ lastUsedAt: expect.any(String), current: true }]);
      await post('refresh', { refreshToken: body.data.refreshToken }).expect(200);
      await post('refresh', { refreshToken: other.refreshToken }).expect(401);
      await security(other.accessToken).expect(401);
    });
  });

  describe('changing the address', () => {
    const change = (session: Session, address: string, currentPassword = PASSWORD) =>
      post('email/change', { currentPassword, newEmail: address }, session.accessToken);

    it('takes effect only after the new address is confirmed, and tells the old one twice', async () => {
      const member = await register();
      const next = newEmail();
      mail.sent = [];
      await change(member, next, 'wrong').expect(401);
      expect(code((await change(member, member.email).expect(400)).body)).toBe('EMAIL_UNCHANGED');
      await change(member, next).expect(204);
      expect(mail.sent.map((m) => m.to)).toEqual([member.email, next]);
      expect(JSON.stringify(mail.sent[0])).not.toContain(next);
      expect((await security(member.accessToken).expect(200)).body.data).toMatchObject({ email: member.email, pendingEmail: next });

      expect((await post('email/confirm', { token: mail.token(next, '/verify-email') }).expect(200)).body.data).toEqual({ email: next, changed: true });
      expect((await security(member.accessToken).expect(200)).body.data).toMatchObject({ email: next, emailVerified: true, pendingEmail: null });
      expect(mail.sent.at(-1)).toMatchObject({ to: member.email, subject: 'تغيّر بريد حسابك في ذكرى' });
      await login(next);
    });

    it('answers the same for an address of another account, and sends that address nothing', async () => {
      const member = await register();
      const other = await register();
      mail.sent = [];
      await change(member, other.email).expect(204);
      expect(mail.sent.map((m) => m.to)).toEqual([member.email]);
    });

    it('starts nothing when the current address could not be told', async () => {
      const member = await register();
      mail.failing = true;
      await change(member, newEmail()).expect(503);
      expect((await security(member.accessToken).expect(200)).body.data.pendingEmail).toBeNull();
    });

    it('«لم أكن أنا» brings back an account whose address a thief moved twice, with its data', async () => {
      const owner = await register();
      await prisma.practiceSettings.create({ data: { userId: owner.id, hijriOffset: 1, clientUpdatedAt: new Date() } });
      const thief = await login(owner.email);
      const [second, third] = [newEmail(), newEmail()];
      await change(thief, second).expect(204);
      const ownerLink = mail.token(owner.email, '/not-me');
      await post('email/confirm', { token: mail.token(second, '/verify-email') }).expect(200);
      await passMinutes(owner.id, 2);
      await change(thief, third).expect(204);
      const thiefLink = mail.token(second, '/not-me');
      await post('email/confirm', { token: mail.token(third, '/verify-email') }).expect(200);

      // The old address stays promised to its owner: the thief cannot sign up with it to block the way back.
      expect(code((await post('register', { email: owner.email, password: PASSWORD, displayName: 'x' }).expect(409)).body)).toBe('EMAIL_ALREADY_REGISTERED');

      const { resetToken } = (await post('email/restore', { token: ownerLink }).expect(200)).body.data;
      await security(thief.accessToken).expect(401);
      await post('refresh', { refreshToken: thief.refreshToken }).expect(401);
      await post('login', { email: owner.email, password: PASSWORD }).expect(401); // the thief knew this password
      await post('login', { email: third, password: PASSWORD }).expect(401);
      expect(code((await post('email/restore', { token: thiefLink }).expect(400)).body)).toBe('LINK_REPLACED');

      await post('password/reset', { token: resetToken, newPassword: NEW_PASSWORD }).expect(204);
      const session = await login(owner.email, NEW_PASSWORD);
      expect((await request(app.getHttpServer()).get('/v1/auth/me').set('Authorization', `Bearer ${session.accessToken}`).expect(200)).body.data.id).toBe(owner.id);
      expect(await prisma.practiceSettings.count({ where: { userId: owner.id } })).toBe(1);
    });

    it('«لم أكن أنا» before the confirmation stops the change', async () => {
      const owner = await register();
      const next = newEmail();
      await change(owner, next).expect(204);
      const confirm = mail.token(next, '/verify-email');
      await post('email/restore', { token: mail.token(owner.email, '/not-me') }).expect(200);
      expect(code((await post('email/confirm', { token: confirm }).expect(400)).body)).toBe('LINK_REPLACED');
      expect((await prisma.user.findUniqueOrThrow({ where: { id: owner.id } })).email).toBe(owner.email);
    });
  });

  describe('signing the other devices out', () => {
    it('ends every session but the caller’s, and their browser reminders', async () => {
      const member = await register();
      const other = await login(member.email);
      await prisma.pushSubscription.create({
        data: { userId: member.id, endpoint: `https://push.example.test/${member.id}`, p256dh: 'p', auth: 'a', timeZone: 'UTC', locale: 'ar' },
      });
      expect((await security(member.accessToken).expect(200)).body.data.sessions).toHaveLength(2);

      await post('sessions/end-others', {}, member.accessToken).expect(204);
      await post('refresh', { refreshToken: other.refreshToken }).expect(401);
      expect(await prisma.pushSubscription.count({ where: { userId: member.id } })).toBe(0);
      const { body } = await post('refresh', { refreshToken: member.refreshToken }).expect(200);
      expect((await security(body.data.accessToken).expect(200)).body.data.sessions).toEqual([{ lastUsedAt: expect.any(String), current: true }]);
    });
  });

  describe('two things at the same moment', () => {
    /** Runs `meanwhile` once, just before the next database transaction of the request under test starts. */
    function beforeNextTransaction(meanwhile: () => Promise<unknown>) {
      const original = prisma.$transaction.bind(prisma) as (...args: unknown[]) => Promise<unknown>;
      const spy = vi.spyOn(prisma, '$transaction');
      spy.mockImplementationOnce((async (...args: unknown[]) => {
        await meanwhile();
        return original(...args);
      }) as never);
      return spy;
    }
    async function resetLink(email: string): Promise<string> {
      await post('password/forgot', { email }).expect(204);
      return mail.token(email, '/reset-password');
    }
    afterEach(() => vi.restoreAllMocks());

    it('a dead family used again signs nobody out', async () => {
      const member = await register();
      await post('refresh', { refreshToken: member.refreshToken }).expect(200);
      const hourAgo = new Date(Date.now() - 60 * 60_000);
      await prisma.refreshToken.updateMany({ where: { userId: member.id, revokedAt: { not: null } }, data: { revokedAt: hourAgo, replacedAt: hourAgo } });
      const healthy = await login(member.email);

      // The first reuse is caught: the copied family dies, and the healthy device gets 401 once, then refreshes.
      await post('refresh', { refreshToken: member.refreshToken }).expect(401);
      await security(healthy.accessToken).expect(401);
      const renewed: Session = (await post('refresh', { refreshToken: healthy.refreshToken }).expect(200)).body.data;
      await security(renewed.accessToken).expect(200);

      // From then on the old token has no power over the account.
      for (let i = 0; i < 3; i += 1) await post('refresh', { refreshToken: member.refreshToken }).expect(401);
      await security(renewed.accessToken).expect(200);
    });

    it('a refresh in flight when its family is caught leaves no session', async () => {
      const member = await register();
      const copied = member.refreshToken;
      const renewed: Session = (await post('refresh', { refreshToken: copied }).expect(200)).body.data;
      const hourAgo = new Date(Date.now() - 60 * 60_000);
      await prisma.refreshToken.updateMany({ where: { userId: member.id, revokedAt: { not: null } }, data: { revokedAt: hourAgo, replacedAt: hourAgo } });
      const live = () => prisma.refreshToken.count({ where: { userId: member.id, revokedAt: null } });

      beforeNextTransaction(() => post('refresh', { refreshToken: copied }).expect(401));
      await post('refresh', { refreshToken: renewed.refreshToken }).expect(401);
      expect(await live()).toBe(0);
    });

    it('a refresh in flight when the member signs out leaves no session', async () => {
      const member = await register();
      beforeNextTransaction(() => post('logout', { refreshToken: member.refreshToken }, member.accessToken));
      await post('refresh', { refreshToken: member.refreshToken }).expect(401);
      expect(await prisma.refreshToken.count({ where: { userId: member.id, revokedAt: null } })).toBe(0);
    });

    it('a password change that was checked before a reset does not overwrite the reset', async () => {
      const member = await register();
      const token = await resetLink(member.email);
      beforeNextTransaction(() => post('password/reset', { token, newPassword: NEW_PASSWORD }).expect(204));
      const late = await post('password/change', { currentPassword: PASSWORD, newPassword: 'thief-password-9' }, member.accessToken).expect(401);
      expect(code(late.body)).toBe('INVALID_CREDENTIALS');
      await login(member.email, NEW_PASSWORD);
    });

    it('an address change that was checked before a reset sends no link', async () => {
      const member = await register();
      const token = await resetLink(member.email);
      const next = newEmail();
      beforeNextTransaction(() => post('password/reset', { token, newPassword: NEW_PASSWORD }).expect(204));
      await post('email/change', { currentPassword: PASSWORD, newEmail: next }, member.accessToken).expect(401);
      expect(mail.sent.some((m) => m.to === next)).toBe(false);
      expect(await prisma.accountToken.count({ where: { userId: member.id, purpose: { in: ['CHANGE_EMAIL', 'RESTORE_EMAIL'] } } })).toBe(0);
    });

    it('a sign-in with the old password that was checked before a reset leaves no session', async () => {
      const member = await register();
      const token = await resetLink(member.email);
      beforeNextTransaction(() => post('password/reset', { token, newPassword: NEW_PASSWORD }).expect(204));
      expect(code((await post('login', { email: member.email, password: PASSWORD }).expect(401)).body)).toBe('INVALID_CREDENTIALS');
      expect(await prisma.refreshToken.count({ where: { userId: member.id, revokedAt: null } })).toBe(0);
    });

    it('a reset link sent to an address the account has left does nothing', async () => {
      const member = await register();
      const token = await resetLink(member.email);
      await prisma.user.update({ where: { id: member.id }, data: { email: newEmail() } });
      expect(code((await post('password/reset', { token, newPassword: NEW_PASSWORD }).expect(400)).body)).toBe('LINK_REPLACED');
    });
  });

  describe('the messages of a day', () => {
    const fill = (share: MailShareName, count: number = DAILY_SHARES[share].total) =>
      prisma.sentMail.createMany({ data: Array.from({ length: count }, () => ({ share })) });
    const changeEmail = (session: Session, address: string) => post('email/change', { currentPassword: PASSWORD, newEmail: address }, session.accessToken);
    beforeEach(() => prisma.sentMail.deleteMany());

    it('messages asked for at the same moment do not pass the share', async () => {
      const member = await register();
      await prisma.sentMail.deleteMany();
      await fill('passwordChanged', DAILY_SHARES.passwordChanged.total - 1);
      const places = await Promise.all(Array.from({ length: 8 }, () => app.get(AccountMailer).takePlace('passwordChanged', member.id)));
      expect(places.filter(({ id }) => id !== null)).toHaveLength(1);
    });

    it('resets asked for at the same moment for one account do not pass its hourly limit', async () => {
      const member = await register();
      const askEightTimes = () => Promise.all(Array.from({ length: 8 }, () => post('password/forgot', { email: member.email }).expect(204)));
      mail.sent = [];
      await askEightTimes();
      expect(mail.sent).toHaveLength(1); // one a minute
      await passMinutes(member.id, 2);
      await askEightTimes();
      await passMinutes(member.id, 2);
      await askEightTimes();
      expect(mail.sent).toHaveLength(2); // two an hour
      await post('password/reset', { token: mail.token(member.email, '/reset-password'), newPassword: NEW_PASSWORD }).expect(204);
    });

    it('the shares together stay under the 300 a day of the provider', () => {
      expect(Object.values(DAILY_SHARES).reduce((sum, share) => sum + share.total, 0)).toBeLessThan(300);
    });

    it('no account passes its part of a share that has one', async () => {
      const stranger = await register();
      await prisma.sentMail.deleteMany();
      for (const share of ['verify', 'confirmNewEmail', 'passwordChanged', 'emailChangeRequested', 'emailChanged'] as const) {
        const { perAccount } = DAILY_SHARES[share];
        const take = (hoursAgo: number) => app.get(AccountMailer).takePlace(share, stranger.id, new Date(Date.now() - hoursAgo * 60 * 60_000));
        for (let i = 0; i < perAccount; i += 1) expect((await take(2 * (perAccount - i))).id).not.toBeNull();
        expect(await take(0), share).toEqual({ id: null, refusedBy: 'day' });
      }
    });

    it('a message the provider refused gives its place back; one it may have sent does not', async () => {
      const mailer = app.get(AccountMailer);
      const member = await register();
      await prisma.sentMail.deleteMany();
      const send = vi.spyOn(mail, 'send');
      for (const [failure, left] of [[new MailRefusedError('refused'), 0], [new Error('timeout'), 1]] as const) {
        send.mockRejectedValueOnce(failure);
        expect(await mailer.send((await mailer.takePlace('passwordChanged', member.id)).id!, 'passwordChanged', member.email)).toBe(false);
        expect(await prisma.sentMail.count()).toBe(left);
      }
      send.mockRestore();
    });

    it('without a place no confirmation is sent and no change of address starts, but an account is still created', async () => {
      const member = await register();
      const token = mail.token(member.email, '/verify-email');
      await passMinutes(member.id, 2);
      await fill('verify');
      await fill('confirmNewEmail');
      mail.sent = [];
      expect(code((await post('email/verification', {}, member.accessToken).expect(503)).body)).toBe('EMAIL_NOT_SENT');
      expect(code((await changeEmail(member, newEmail()).expect(503)).body)).toBe('EMAIL_NOT_SENT');
      await register();
      expect(mail.sent).toEqual([]);
      await post('email/confirm', { token }).expect(200); // the link sent before still works
    });

    it('unconfirmed accounts can ask for a reset, and cannot use up the share of the confirmed ones', async () => {
      const confirmed = await register();
      await post('email/confirm', { token: mail.token(confirmed.email, '/verify-email') }).expect(200);
      const unconfirmed = await register();
      mail.sent = [];
      await post('password/forgot', { email: unconfirmed.email }).expect(204);
      expect(mail.sent.map((m) => m.to)).toEqual([unconfirmed.email]);

      await fill('resetUnconfirmed');
      await passMinutes(unconfirmed.id, 2);
      await post('password/forgot', { email: unconfirmed.email }).expect(204);
      await post('password/forgot', { email: confirmed.email }).expect(204);
      expect(mail.sent.map((m) => m.to)).toEqual([unconfirmed.email, confirmed.email]);
    });

    it('a reset that has no place, or that the provider did not take, answers the same and keeps the last link working', async () => {
      const member = await register();
      await post('password/forgot', { email: member.email }).expect(204);
      const token = mail.token(member.email, '/reset-password');

      await passMinutes(member.id, 2);
      mail.failing = true;
      await post('password/forgot', { email: member.email }).expect(204);
      mail.failing = false;
      await fill('resetUnconfirmed');
      await post('password/forgot', { email: member.email }).expect(204);

      expect(mail.token(member.email, '/reset-password')).toBe(token);
      await post('password/reset', { token, newPassword: NEW_PASSWORD }).expect(204);
    });

    it('ten resets asked for over the day do not hold back the next one', async () => {
      const member = await register();
      const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60_000);
      await prisma.sentMail.createMany({
        data: Array.from({ length: 10 }, (_, i) => ({ share: 'resetUnconfirmed', userId: member.id, sentAt: hoursAgo(2 * (i + 1)) })),
      });
      mail.sent = [];
      await post('password/forgot', { email: member.email }).expect(204);
      await post('password/reset', { token: mail.token(member.email, '/reset-password'), newPassword: NEW_PASSWORD }).expect(204);
    });

    it('two resets an hour; the last link works until another can be sent', async () => {
      expect(ACCOUNT_TOKEN_TTL_MS.RESET_PASSWORD).toBeGreaterThanOrEqual(HOUR_LIMIT_MS);
      const member = await register();
      mail.sent = [];
      for (let i = 0; i < 4; i += 1) {
        await post('password/forgot', { email: member.email }).expect(204);
        await passMinutes(member.id, 2);
      }
      expect(mail.sent).toHaveLength(2);
      await post('password/reset', { token: mail.token(member.email, '/reset-password'), newPassword: NEW_PASSWORD }).expect(204);
    });

    it('the notice of a changed password goes to a confirmed address only, whatever strangers sent', async () => {
      const member = await register();
      const token = mail.token(member.email, '/verify-email');
      for (const share of ['verify', 'resetConfirmed', 'resetUnconfirmed'] as const) await fill(share);
      mail.sent = [];
      const { body } = await post('password/change', { currentPassword: PASSWORD, newPassword: NEW_PASSWORD }, member.accessToken).expect(200);
      expect(mail.sent).toEqual([]);

      await post('email/confirm', { token }).expect(200);
      await post('password/change', { currentPassword: NEW_PASSWORD, newPassword: PASSWORD }, body.data.accessToken).expect(200);
      expect(mail.sent.map((m) => m.to)).toEqual([member.email]);
    });

    it('an address does not change while the old one cannot be told; the same link works later', async () => {
      const member = await register();
      const next = newEmail();
      await changeEmail(member, next).expect(204);
      const token = mail.token(next, '/verify-email');
      await fill('emailChanged');
      expect(code((await post('email/confirm', { token }).expect(503)).body)).toBe('EMAIL_NOT_SENT');
      expect((await security(member.accessToken).expect(200)).body.data).toMatchObject({ email: member.email, pendingEmail: next });

      await prisma.sentMail.deleteMany({ where: { share: 'emailChanged' } });
      await post('email/confirm', { token }).expect(200);
      expect(mail.sent.at(-1)!.to).toBe(member.email);
    });

    it('a change asked for has its own share, apart from a change made', async () => {
      const member = await register();
      await fill('emailChangeRequested');
      mail.sent = [];
      await changeEmail(member, newEmail()).expect(503);
      expect(mail.sent).toEqual([]);
      expect(await prisma.sentMail.count({ where: { userId: member.id, share: 'confirmNewEmail' } })).toBe(0);
      expect((await app.get(AccountMailer).takePlace('emailChanged', member.id)).id).not.toBeNull();
    });
  });
});

describe('Account security without an e-mail provider (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const created = await createTestApp();
    app = created.app;
    await truncateAll(created.prisma);
  });
  afterAll(() => closeTestApp(app));

  it('says so, still signs people up, and still changes the password', async () => {
    const server = app.getHttpServer();
    expect((await request(server).get('/v1/auth/config').expect(200)).body.data).toEqual({ emailEnabled: false });
    const { body } = await request(server).post('/v1/auth/register').send({ email: 'off@example.test', password: PASSWORD, displayName: 'عضو' }).expect(201);
    const res = await request(server).post('/v1/auth/password/forgot').send({ email: 'off@example.test' }).expect(503);
    expect(res.body.error.code).toBe('EMAIL_DISABLED');
    await request(server)
      .post('/v1/auth/password/change')
      .set('Authorization', `Bearer ${body.data.accessToken}`)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
      .expect(200);
  });
});
