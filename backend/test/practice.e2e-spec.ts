/**
 * E2E spec for the practice module: the public catalog, evidence, occasion calendar and ICS feed,
 * practice sync (/me/practice), the encrypted sin vault (/me/sin-vault), and account export / deletion
 * (/auth/me).
 */

import { INestApplication } from '@nestjs/common';
import { DEFAULT_METHOD_CONFIG, MAX_EXCUSED_DAYS } from '@thekra/practice-core';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { QF_MAWDU, QF_OCR, QF_OCR_VERIFIED, QF_UNGRADED, seedTestFixtures } from './fixtures/seed-test-fixtures.js';
import { truncateAll } from './helpers/reset-db.js';
import { adminAuthHeaders, closeTestApp, createTestApp, userAuthHeaders } from './helpers/test-app.js';

const SEED_VERSE = '00000000-0000-4000-8000-000000000001'; // Al-Hujurat 49:12
const UNKNOWN = '00000000-0000-4000-8000-00000000dead';
const PLAN_ID = '11111111-1111-4111-8111-111111111111';
const PLAN2_ID = '11111111-1111-4111-8111-111111111112';
const REL_ID = '22222222-2222-4222-8222-222222222222';
const T = (minute: number) => `2026-10-28T10:${String(minute).padStart(2, '0')}:00.000Z`;
const PLAN = {
  id: PLAN_ID,
  habitKey: 'duha',
  deedSlug: 'nawafil',
  title: 'Duha',
  unit: 'times',
  amount: 1,
  ceiling: null,
  activeDaysPerWeek: 3,
  slots: ['09:30', '11:00'],
  rule: { kind: 'daily' },
  createdOn: '2026-10-28',
  amountChangedOn: '2026-10-28',
  ebbSince: null,
  season: null,
  clientUpdatedAt: T(0),
  deletedAt: null,
};
const RELATIVE = {
  id: REL_ID,
  name: 'خالتي',
  relation: 'خالة',
  rule: { kind: 'everyNWeeks', n: 1, weekday: 5, anchor: '2026-10-30' },
  lastContactedOn: null,
  clientUpdatedAt: T(0),
  deletedAt: null,
};
/** What the server returns for a plan / relative an older client sent (missing phase-2/6 and later fields = defaults). */
const PHASE2_PLAN_DEFAULTS = {
  pausedOn: null,
  resumedOn: null,
  establishedOn: null,
  slotAnchors: null,
  loops: null,
  minimum: null,
  startAmount: null,
  restartedOn: null,
  unitMinutes: null,
  method: null,
};
const planOut = <T extends object>(plan: T) => ({ ...PHASE2_PLAN_DEFAULTS, ...plan });
const relativeOut = <T extends object>(relative: T) => ({ circle: 'kin', ...relative });
const b64 = (bytes: number) => Buffer.alloc(bytes, 9).toString('base64');
const VAULT = { ciphertext: b64(300), iv: b64(12), salt: b64(16), kdf: 'pbkdf2-sha256', iterations: 210000 };

describe('Practice, calendar and account endpoints (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const server = () => app.getHttpServer();

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await truncateAll(prisma);
    await seedTestFixtures();
  });

  afterAll(async () => {
    await closeTestApp(app);
  });

  // ── Public catalog and evidence ────────────────────────────────────────────

  it('GET /v1/practice/catalog → 200 { data: { occasions, habits, sinPrograms } }, CDN-cached', async () => {
    const res = await request(server()).get('/v1/practice/catalog').expect(200);
    expect(Object.keys(res.body.data)).toEqual(['occasions', 'habits', 'customMakeUp', 'sinReturns', 'sinPrograms', 'deedBranches', 'stories', 'mujahada']);
    expect(Object.keys(res.body.data.sinPrograms)).toEqual(['review', 'common', 'tracks', 'programs', 'moment']);
    expect(res.body.data.occasions.find((o: { key: string }) => o.key === 'arafah')).toMatchObject({
      deed: 'siyam',
      rule: { kind: 'hijriYearly', month: 12, day: 9 },
    });
    expect(res.headers['cache-control']).toBe('public, s-maxage=600, stale-while-revalidate=3600');
  });

  it('GET /v1/practice/evidence → only published texts, in the order asked', async () => {
    const ids = [QF_OCR_VERIFIED, UNKNOWN, QF_MAWDU, QF_UNGRADED, QF_OCR, SEED_VERSE].join(',');
    const res = await request(server()).get(`/v1/practice/evidence?ids=${ids}&lang=en`).expect(200);
    expect(res.body.data.map((q: { id: string }) => q.id)).toEqual([QF_OCR_VERIFIED, SEED_VERSE]);
    expect(res.body.data[1]).toMatchObject({ id: SEED_VERSE, type: 'QURAN_VERSE', textAr: expect.any(String) });
    expect(res.body.data[1]).not.toHaveProperty('rawPayload');
    expect(res.headers['cache-control']).toContain('public, s-maxage=120');
  });

  it('GET /v1/practice/evidence rejects no ids, a bad id and more than 50 ids', async () => {
    expect((await request(server()).get('/v1/practice/evidence').expect(400)).body.error.code).toBe('VALIDATION_FAILED');
    await request(server()).get('/v1/practice/evidence?ids=not-a-uuid').expect(400);
    const many = Array.from({ length: 51 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`).join(',');
    await request(server()).get(`/v1/practice/evidence?ids=${many}`).expect(400);
  });

  // ── Occasion calendar ───────────────────────────────────────────────────────

  it('GET /v1/calendar/occasions → Arafah 1448 on 2027-05-15, sorted by date', async () => {
    const res = await request(server()).get('/v1/calendar/occasions?from=2027-05-10&to=2027-05-20').expect(200);
    const days: Array<{ key: string; date: string }> = res.body.data;
    expect(days.find((d) => d.key === 'arafah')).toEqual({
      key: 'arafah',
      date: '2027-05-15',
      titleAr: 'صيام يوم عرفة (9 ذو الحجة)',
      titleEn: 'Fasting the Day of Arafah (9 Dhu al-Hijja)',
      deed: 'siyam',
      basis: 'text',
      hijri: { year: 1448, month: 12, day: 9 },
    });
    expect(days.map((d) => d.date)).toEqual(days.map((d) => d.date).sort());
    expect(res.headers['cache-control']).toBe('public, s-maxage=300, stale-while-revalidate=60');
  });

  it('GET /v1/calendar/occasions applies hijriOffset and rejects bad input', async () => {
    const shifted = await request(server()).get('/v1/calendar/occasions?from=2027-05-10&to=2027-05-20&hijriOffset=-1').expect(200);
    expect(shifted.body.data.find((d: { key: string }) => d.key === 'arafah').date).toBe('2027-05-16');
    const tooLong = await request(server()).get('/v1/calendar/occasions?from=2027-01-01&to=2028-03-01').expect(400);
    expect(tooLong.body.error.code).toBe('DATE_RANGE_TOO_LONG');
    const reversed = await request(server()).get('/v1/calendar/occasions?from=2027-01-02&to=2027-01-01').expect(400);
    expect(reversed.body.error.code).toBe('DATE_RANGE_INVALID');
    await request(server()).get('/v1/calendar/occasions?hijriOffset=3').expect(400);
    await request(server()).get('/v1/calendar/occasions?from=2027-1-1').expect(400);
  });

  it('GET /v1/calendar/occasions accepts the ?lang= every client adds, and still rejects an unknown one', async () => {
    await request(server()).get('/v1/calendar/occasions?from=2027-05-10&to=2027-05-20&lang=ar').expect(200);
    await request(server()).get('/v1/calendar/occasions?lang=en').expect(200);
    await request(server()).get('/v1/calendar/occasions?lang=fr').expect(400);
  });

  it('GET /v1/calendar/occasions.ics → text/calendar, CRLF, cached, not wrapped in JSON (GET and HEAD)', async () => {
    const res = await request(server())
      .get('/v1/calendar/occasions.ics?lang=en&months=2')
      .buffer(true)
      .parse((response, done) => {
        let text = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => (text += chunk));
        response.on('end', () => done(null, text));
      })
      .expect(200);
    const body = res.body as string;
    expect(res.headers['content-type']).toBe('text/calendar; charset=utf-8');
    expect(res.headers['content-disposition']).toBe('inline; filename="thekra-occasions-en.ics"');
    expect(res.headers['cache-control']).toBe('public, s-maxage=600, stale-while-revalidate=3600');
    expect(body.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(body.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(body).toContain('BEGIN:VEVENT\r\n');
    expect(body).toContain('X-WR-CALNAME:Thekra: sunnah occasions');
    expect(body).toMatch(/URL:https:\/\/thekra-web\.vercel\.app\/en\/good-deeds\//);
    await request(server()).head('/v1/calendar/occasions.ics').expect(200);
    const bad = await request(server()).get('/v1/calendar/occasions.ics?months=25').expect(400);
    expect(bad.body.error.code).toBe('VALIDATION_FAILED');
  });

  // ── Topic details ───────────────────────────────────────────────────────────

  it('GET /v1/good-deeds/dhikr → schedule { habits, occasions } for that deed', async () => {
    const res = await request(server()).get('/v1/good-deeds/dhikr').expect(200);
    expect(res.body.data.slug).toBe('dhikr');
    expect(res.body.data.schedule.habits.map((h: { key: string }) => h.key)).toEqual(['adhkar-sabah-masa', 'tasbih-after-salah']);
    expect(res.body.data.schedule.occasions).toEqual([]);
  });

  it('GET /v1/sins/:slug → program { available, category } and nothing else about it', async () => {
    const ghibah = await request(server()).get('/v1/sins/ghibah').expect(200);
    expect(ghibah.body.data.program).toEqual({ available: true, category: 'haqq_ibad' });
    const namimah = await request(server()).get('/v1/sins/namimah').expect(200);
    // Every sin can start the common program (owner, 2026-11-01); without a written one the visitor picks the category.
    expect(namimah.body.data.program).toEqual({ available: true, category: null });
  });

  // ── Account: practice sync, sin vault, export, delete ──────────────────────

  it('/me/practice, /me/sin-vault, /auth/me/export and DELETE /auth/me require a token', async () => {
    expect((await request(server()).get('/v1/me/practice').expect(401)).body.error.code).toBe('UNAUTHENTICATED');
    await request(server()).post('/v1/me/practice/sync').send({ since: null, changes: {} }).expect(401);
    await request(server()).get('/v1/me/sin-vault').expect(401);
    await request(server()).put('/v1/me/sin-vault').send({ ...VAULT, version: 0 }).expect(401);
    await request(server()).delete('/v1/me/sin-vault').expect(401);
    await request(server()).get('/v1/auth/me/export').expect(401);
    await request(server()).delete('/v1/auth/me').send({ password: 'x' }).expect(401);
  });

  async function register(): Promise<{ email: string; password: string; userId: string; auth: Record<string, string>; refreshToken: string }> {
    const email = `practice-${Date.now()}-${Math.random().toString(36).slice(2)}@thekra.test`;
    const password = 'password123456';
    const res = await request(server()).post('/v1/auth/register').send({ email, password, displayName: 'Test User' }).expect(201);
    return {
      email,
      password,
      userId: res.body.data.user.id,
      auth: { Authorization: `Bearer ${res.body.data.accessToken}` },
      refreshToken: res.body.data.refreshToken,
    };
  }

  const sync = (auth: Record<string, string>, body: unknown) => request(server()).post('/v1/me/practice/sync').set(auth).send(body as object);

  it('syncs settings, plans, logs, relatives and contacts with the merge rules', async () => {
    const { auth } = await register();
    const empty = await request(server()).get('/v1/me/practice').set(auth).expect(200);
    expect(empty.body.data).toMatchObject({ settings: null, plans: [], logs: [], relatives: [], contacts: [] });
    expect(empty.headers['cache-control']).toBe('private, no-store');

    const first = await sync(auth, {
      since: null,
      changes: {
        settings: { hijriOffset: 1, reminderTimes: ['07:00'], freeMinutesPerDay: 60, clientUpdatedAt: T(0) },
        plans: [PLAN],
        logs: [{ planId: PLAN_ID, date: '2026-10-28', amount: 2 }],
        relatives: [RELATIVE],
        contacts: [{ relativeId: REL_ID, date: '2026-10-20' }],
      },
    }).expect(200);
    expect(first.headers['cache-control']).toBe('private, no-store');
    const data = first.body.data;
    expect(data.serverTime).toEqual(expect.any(String));
    expect(data.settings).toMatchObject({ hijriOffset: 1, reminderTimes: ['07:00'], freeMinutesPerDay: 60, clientUpdatedAt: T(0) });
    expect(data.plans).toEqual([planOut(PLAN)]);
    expect(data.logs).toEqual([{ planId: PLAN_ID, date: '2026-10-28', amount: 2 }]);
    expect(data.relatives).toEqual([relativeOut(RELATIVE)]);
    expect(data.contacts).toEqual([{ relativeId: REL_ID, date: '2026-10-20', deleted: false }]);

    // Older writes lose (and come back with the winning copy); a smaller log never lowers the amount.
    const stale = await sync(auth, {
      since: data.serverTime,
      changes: {
        settings: { hijriOffset: 0, clientUpdatedAt: '2026-10-27T00:00:00.000Z' },
        plans: [{ ...PLAN, title: 'old', clientUpdatedAt: '2026-10-27T00:00:00.000Z' }],
        logs: [{ planId: PLAN_ID, date: '2026-10-28', amount: 1 }],
      },
    }).expect(200);
    expect(stale.body.data.settings.hijriOffset).toBe(1);
    expect(stale.body.data.plans).toEqual([planOut(PLAN)]);
    expect(stale.body.data.logs).toEqual([{ planId: PLAN_ID, date: '2026-10-28', amount: 2 }]);

    // Newer writes win; a larger log raises it; a contact undo is a tombstone; a plan tombstone wins when newer.
    await sync(auth, {
      since: null,
      changes: {
        plans: [{ ...PLAN, title: 'Duha (2)', amount: 2, clientUpdatedAt: T(5) }, { ...PLAN, id: PLAN2_ID, clientUpdatedAt: T(5) }],
        logs: [{ planId: PLAN_ID, date: '2026-10-28', amount: 5 }],
        contacts: [{ relativeId: REL_ID, date: '2026-10-20', deleted: true }],
      },
    }).expect(200);
    await sync(auth, { since: null, changes: { plans: [{ id: PLAN2_ID, clientUpdatedAt: T(6), deletedAt: T(6) }] } }).expect(200);
    // A tombstone for a plan the server never saw is kept, so a stale device cannot bring it back.
    const unseen = '99999999-9999-4999-8999-999999999999';
    const tomb = await sync(auth, { since: null, changes: { plans: [{ id: unseen, clientUpdatedAt: T(7), deletedAt: T(7) }] } }).expect(200);
    expect(tomb.body.data.plans.find((p: { id: string }) => p.id === unseen)).toEqual({ id: unseen, clientUpdatedAt: T(7), deletedAt: T(7) });
    await sync(auth, { since: null, changes: { plans: [{ ...PLAN, id: unseen, clientUpdatedAt: T(2) }] } }).expect(200);
    const all = await request(server()).get('/v1/me/practice').set(auth).expect(200);
    const plans = all.body.data.plans as Array<{ id: string; title: string; deletedAt: string | null }>;
    expect(plans.find((p) => p.id === PLAN_ID)).toMatchObject({ title: 'Duha (2)', amount: 2, deletedAt: null });
    expect(plans.find((p) => p.id === PLAN2_ID)).toEqual({ id: PLAN2_ID, clientUpdatedAt: T(6), deletedAt: T(6) });
    expect(all.body.data.logs).toEqual([{ planId: PLAN_ID, date: '2026-10-28', amount: 5 }]);
    expect(all.body.data.contacts).toEqual([{ relativeId: REL_ID, date: '2026-10-20', deleted: true }]);

    // A later non-deleted contact clears the tombstone; an older plan write cannot resurrect the tombstone.
    await sync(auth, {
      since: null,
      changes: {
        contacts: [{ relativeId: REL_ID, date: '2026-10-20' }],
        plans: [{ ...PLAN, id: PLAN2_ID, clientUpdatedAt: T(1) }],
      },
    }).expect(200);
    const after = await request(server()).get('/v1/me/practice').set(auth).expect(200);
    expect(after.body.data.contacts).toEqual([{ relativeId: REL_ID, date: '2026-10-20', deleted: false }]);
    expect(after.body.data.plans.find((p: { id: string }) => p.id === PLAN2_ID).deletedAt).toBe(T(6));
    expect(after.body.data.plans.find((p: { id: string }) => p.id === '99999999-9999-4999-8999-999999999999').deletedAt).toBe(T(7));

    // ?since returns only what changed after it.
    const later = await request(server()).get(`/v1/me/practice?since=${encodeURIComponent('2999-01-01T00:00:00.000Z')}`).set(auth).expect(200);
    expect(later.body.data).toMatchObject({ settings: null, plans: [], logs: [], relatives: [], contacts: [] });
    await request(server()).get('/v1/me/practice?since=yesterday').set(auth).expect(400);
  });

  it('orders equal times like practice-core, keeps fractional amounts and the logs of a deleted plan', async () => {
    const { auth } = await register();
    const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const plan = { ...PLAN, id, amount: 2.5, ceiling: 7.5, clientUpdatedAt: T(20) };
    await sync(auth, { since: null, changes: { plans: [{ ...plan, title: 'B' }], logs: [{ planId: id, date: '2026-10-28', amount: 1.5 }] } }).expect(200);
    // Equal time, smaller canonical JSON: loses; larger: wins.
    const smaller = await sync(auth, { since: null, changes: { plans: [{ ...plan, title: 'A' }] } }).expect(200);
    expect(smaller.body.data.plans.find((p: { id: string }) => p.id === id)).toMatchObject({ title: 'B', amount: 2.5, ceiling: 7.5 });
    await sync(auth, { since: null, changes: { plans: [{ ...plan, title: 'C' }] } }).expect(200);
    // Equal time: a tombstone beats the live record; the logs stay.
    await sync(auth, { since: null, changes: { plans: [{ id, clientUpdatedAt: T(20), deletedAt: T(20) }], logs: [{ planId: id, date: '2026-10-29', amount: 0.5 }] } }).expect(200);
    let view = await request(server()).get('/v1/me/practice').set(auth).expect(200);
    expect(view.body.data.plans).toEqual([{ id, clientUpdatedAt: T(20), deletedAt: T(20) }]);
    expect(view.body.data.logs).toEqual([
      { planId: id, date: '2026-10-28', amount: 1.5 },
      { planId: id, date: '2026-10-29', amount: 0.5 },
    ]);
    // A newer edit restores the plan, with its logs.
    await sync(auth, { since: null, changes: { plans: [{ ...plan, title: 'restored', clientUpdatedAt: T(21) }] } }).expect(200);
    view = await request(server()).get('/v1/me/practice').set(auth).expect(200);
    expect(view.body.data.plans).toEqual([planOut({ ...plan, title: 'restored', clientUpdatedAt: T(21) })]);
    expect(view.body.data.logs).toHaveLength(2);
    // Settings: the client time is stored and echoed.
    const settings = await sync(auth, {
      since: null,
      changes: { settings: { hijriOffset: -1, reminderTimes: ['06:30'], freeMinutesPerDay: null, clientUpdatedAt: T(22) } },
    }).expect(200);
    expect(settings.body.data.settings).toMatchObject({ hijriOffset: -1, reminderTimes: ['06:30'], freeMinutesPerDay: null, clientUpdatedAt: T(22) });
  });

  it('rejects programs, invalid items, oversize requests, other users\' items and too many plans, applying nothing', async () => {
    // Ids are global: these differ from the other tests' items, which belong to other users.
    const planA = { ...PLAN, id: '77777777-7777-4777-8777-777777777777' };
    const relA = { ...RELATIVE, id: '88888888-8888-4888-8888-888888888888' };
    const owner = await register();
    const other = await register();
    await sync(owner.auth, { since: null, changes: { plans: [planA], relatives: [relA] } }).expect(200);

    const programs = await sync(other.auth, { since: null, changes: { plans: [], programs: [] } }).expect(400);
    expect(programs.body.error.code).toBe('PRACTICE_PROGRAMS_NOT_ALLOWED');
    const top = await sync(other.auth, { since: null, programs: [] }).expect(400);
    expect(top.body.error.code).toBe('PRACTICE_PROGRAMS_NOT_ALLOWED');

    const bad = await sync(other.auth, {
      since: null,
      changes: { relatives: [{ ...relA, id: '22222222-2222-4222-8222-222222222299', name: 'call 0791234567' }] },
    }).expect(400);
    expect(bad.body.error).toMatchObject({ code: 'PRACTICE_INVALID', details: { kind: 'relatives', index: 0 } });
    expect(JSON.stringify(bad.body)).not.toContain('0791234567');

    const tooMany = Array.from({ length: 501 }, () => ({ planId: planA.id, date: '2026-10-28', amount: 1 }));
    expect((await sync(other.auth, { since: null, changes: { logs: tooMany } }).expect(413)).body.error.code).toBe('PRACTICE_TOO_LARGE');

    // Another user's plan / relative: 404, and nothing in the request is applied.
    const mine = '33333333-3333-4333-8333-333333333333';
    for (const changes of [
      { plans: [{ ...PLAN, id: mine }], logs: [{ planId: planA.id, date: '2026-10-28', amount: 9 }] },
      { plans: [{ ...PLAN, id: mine }, { ...planA, title: 'hijack', clientUpdatedAt: T(30) }] },
      { plans: [{ ...PLAN, id: mine }], contacts: [{ relativeId: relA.id, date: '2026-10-21' }] },
    ]) {
      expect((await sync(other.auth, { since: null, changes }).expect(404)).body.error.code).toBe('RESOURCE_NOT_FOUND');
    }
    expect((await request(server()).get('/v1/me/practice').set(other.auth).expect(200)).body.data.plans).toEqual([]);
    const ownerView = await request(server()).get('/v1/me/practice').set(owner.auth).expect(200);
    expect(ownerView.body.data.plans).toEqual([planOut(planA)]);
    expect(ownerView.body.data.logs).toEqual([]);
    expect(ownerView.body.data.contacts).toEqual([]);

    // 51 live plans → 422, nothing applied.
    const plans = Array.from({ length: 51 }, (_, i) => ({ ...PLAN, id: `44444444-4444-4444-8444-${String(i).padStart(12, '0')}` }));
    expect((await sync(other.auth, { since: null, changes: { plans } }).expect(422)).body.error.code).toBe('PRACTICE_LIMIT_REACHED');
    expect((await request(server()).get('/v1/me/practice').set(other.auth).expect(200)).body.data.plans).toEqual([]);
    await sync(other.auth, { since: null, changes: { plans: plans.slice(0, 50) } }).expect(200);
  });

  it('W1-13: two parallel syncs of 26 plans each cannot pass the 50-plan limit together', async () => {
    const { auth } = await register();
    const batch = (prefix: string) =>
      Array.from({ length: 26 }, (_, i) => ({ ...PLAN, id: `${prefix}-4444-4444-8444-${String(i).padStart(12, '0')}` }));
    const results = await Promise.all([
      sync(auth, { since: null, changes: { plans: batch('55555555') } }),
      sync(auth, { since: null, changes: { plans: batch('66666666') } }),
    ]);
    expect(results.map((res) => res.status).sort()).toEqual([200, 422]);
    expect((await request(server()).get('/v1/me/practice').set(auth).expect(200)).body.data.plans).toHaveLength(26);
  });

  it('W1-11: a device clock in 2099 does not win against a later edit', async () => {
    const { auth } = await register();
    const id = 'abcdefab-1111-4111-8111-000000000011';
    await sync(auth, { since: null, changes: { plans: [{ ...PLAN, id, title: 'from 2099', clientUpdatedAt: '2099-01-01T00:00:00.000Z' }] } }).expect(200);
    await new Promise((resolve) => setTimeout(resolve, 20));
    await sync(auth, { since: null, changes: { plans: [{ ...PLAN, id, title: 'correct', clientUpdatedAt: new Date().toISOString() }] } }).expect(200);
    const plans = (await request(server()).get('/v1/me/practice').set(auth).expect(200)).body.data.plans as { id: string; title: string }[];
    expect(plans.find((plan) => plan.id === id)?.title).toBe('correct');
  });

  it('W1-12: a log dated 2099 is refused', async () => {
    const { auth } = await register();
    const id = 'abcdefab-1111-4111-8111-000000000012';
    await sync(auth, { since: null, changes: { plans: [{ ...PLAN, id }] } }).expect(200);
    await sync(auth, { since: null, changes: { logs: [{ planId: id, date: '2099-01-01', amount: 1 }] } }).expect(400);
  });

  it('stores the sin vault opaquely with an optimistic version', async () => {
    const { auth } = await register();
    const none = await request(server()).get('/v1/me/sin-vault').set(auth).expect(200);
    expect(none.body).toEqual({ data: { vault: null } });
    expect(none.headers['cache-control']).toBe('private, no-store');

    expect((await request(server()).put('/v1/me/sin-vault').set(auth).send({ ...VAULT, version: 0 }).expect(200)).body).toEqual({
      data: { version: 1 },
    });
    const stale = await request(server()).put('/v1/me/sin-vault').set(auth).send({ ...VAULT, version: 0 }).expect(409);
    expect(stale.body.error).toMatchObject({ code: 'SIN_VAULT_CONFLICT', details: { vault: { ...VAULT, version: 1 } } });
    await request(server()).put('/v1/me/sin-vault').set(auth).send({ ...VAULT, ciphertext: b64(400), version: 1 }).expect(200);
    const read = await request(server()).get('/v1/me/sin-vault').set(auth).expect(200);
    expect(read.body.data.vault).toMatchObject({ ...VAULT, ciphertext: b64(400), version: 2, updatedAt: expect.any(String) });

    const invalid = await request(server()).put('/v1/me/sin-vault').set(auth).send({ ...VAULT, iv: b64(16), version: 2 }).expect(400);
    expect(invalid.body.error.code).toBe('SIN_VAULT_INVALID');
    await request(server()).put('/v1/me/sin-vault').set(auth).send({ ...VAULT, kdf: 'sha1', version: 2 }).expect(400);
    await request(server()).put('/v1/me/sin-vault').set(auth).send({ ...VAULT, iterations: 1000, version: 2 }).expect(400);
    await request(server()).put('/v1/me/sin-vault').set(auth).send({ ...VAULT, version: 2, programs: [] }).expect(400);
    const big = await request(server()).put('/v1/me/sin-vault').set(auth).send({ ...VAULT, ciphertext: b64(128 * 1024 + 3), version: 2 }).expect(413);
    expect(big.body.error.code).toBe('SIN_VAULT_TOO_LARGE');

    await request(server()).delete('/v1/me/sin-vault').set(auth).expect(204);
    expect((await request(server()).get('/v1/me/sin-vault').set(auth).expect(200)).body.data.vault).toBeNull();
  });

  it('phase 2: pause, graduation, people circles and excused days sync with LWW; old clients get defaults', async () => {
    const { auth } = await register();
    const id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const rid = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const paused = { ...PLAN, id, pausedOn: '2026-10-29', resumedOn: null, establishedOn: '2026-10-28', clientUpdatedAt: T(30) };
    const sick = { ...RELATIVE, id: rid, circle: 'sick', rule: { kind: 'everyNDays', n: 2, anchor: '2026-10-28' }, clientUpdatedAt: T(30) };
    const first = await sync(auth, {
      since: null,
      changes: {
        settings: { hijriOffset: 0, reminderTimes: [], excusedDays: ['2026-10-26', '2026-10-27'], clientUpdatedAt: T(30) },
        plans: [paused],
        relatives: [sick],
      },
    }).expect(200);
    expect(first.body.data.plans).toEqual([planOut(paused)]);
    expect(first.body.data.relatives).toEqual([sick]);
    expect(first.body.data.settings).toMatchObject({ excusedDays: ['2026-10-26', '2026-10-27'] });
    const row = await prisma.habitPlan.findUniqueOrThrow({ where: { id } });
    expect(row.pausedOn?.toISOString().slice(0, 10)).toBe('2026-10-29');
    expect(row.establishedOn?.toISOString().slice(0, 10)).toBe('2026-10-28');
    expect((await prisma.relative.findUniqueOrThrow({ where: { id: rid } })).circle).toBe('sick');

    // Resume (newer) wins; an older write that still has the pause loses.
    const resumed = { ...paused, resumedOn: '2026-10-31', clientUpdatedAt: T(32) };
    await sync(auth, { since: null, changes: { plans: [resumed] } }).expect(200);
    const stale = await sync(auth, { since: null, changes: { plans: [{ ...paused, clientUpdatedAt: T(31) }] } }).expect(200);
    expect(stale.body.data.plans.find((p: { id: string }) => p.id === id)).toEqual(planOut(resumed));

    // An older client (no phase-2 fields) that writes later sets the defaults (last writer wins on the whole plan).
    const { pausedOn: _p, resumedOn: _r, establishedOn: _e, ...oldShape } = resumed;
    const old = await sync(auth, { since: null, changes: { plans: [{ ...oldShape, title: 'old client', clientUpdatedAt: T(33) }] } }).expect(200);
    expect(old.body.data.plans.find((p: { id: string }) => p.id === id)).toMatchObject({ title: 'old client', ...PHASE2_PLAN_DEFAULTS });
    // An older client's settings (no excusedDays) clear them only when newer.
    const settings = await sync(auth, { since: null, changes: { settings: { hijriOffset: 1, clientUpdatedAt: T(29) } } }).expect(200);
    expect(settings.body.data.settings).toMatchObject({ hijriOffset: 0, excusedDays: ['2026-10-26', '2026-10-27'] });

    // Invalid phase-2 values are refused with the item index, nothing applied.
    const bad = await sync(auth, { since: null, changes: { plans: [{ ...paused, pausedOn: null, resumedOn: '2026-10-30' }] } }).expect(400);
    expect(bad.body.error.code).toBe('PRACTICE_INVALID');
    await sync(auth, { since: null, changes: { relatives: [{ ...sick, circle: 'colleagues' }] } }).expect(400);
    await sync(auth, { since: null, changes: { settings: { excusedDays: ['2026-10-27', '2026-10-26'], clientUpdatedAt: T(40) } } }).expect(400);
    // The server takes as many hard days as practice-core keeps (a running count reads them all), and not one more.
    const daysFrom = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10));
    await sync(auth, { since: null, changes: { settings: { excusedDays: daysFrom(MAX_EXCUSED_DAYS), clientUpdatedAt: T(29) } } }).expect(200);
    await sync(auth, { since: null, changes: { settings: { excusedDays: daysFrom(MAX_EXCUSED_DAYS + 1), clientUpdatedAt: T(40) } } }).expect(400);

    const exported = await request(server()).get('/v1/auth/me/export').set(auth).expect(200);
    expect(exported.body.data.practice.relatives).toEqual([expect.objectContaining({ id: rid, circle: 'sick' })]);
    expect(exported.body.data.practice.settings).toMatchObject({ excusedDays: ['2026-10-26', '2026-10-27'] });
    expect(exported.body.data.practice.plans).toEqual([expect.objectContaining({ id, pausedOn: null })]);

    // Phase 6: prayer anchors per slot round-trip; an invalid anchor is refused.
    const anchored = { ...resumed, slotAnchors: ['after-fajr', null], clientUpdatedAt: T(34) };
    const withAnchors = await sync(auth, { since: null, changes: { plans: [anchored] } }).expect(200);
    expect(withAnchors.body.data.plans.find((p: { id: string }) => p.id === id)).toMatchObject({ slotAnchors: ['after-fajr', null] });
    expect((await prisma.habitPlan.findUniqueOrThrow({ where: { id } })).slotAnchors).toEqual(['after-fajr', null]);
    await sync(auth, { since: null, changes: { plans: [{ ...anchored, slotAnchors: ['at-noon', null], clientUpdatedAt: T(35) }] } }).expect(400);

    // «حلقة العادة» (2026-11-01): loops round-trip exactly as written (jsonb key order is restored), stay on the plan's
    // last-writer-wins version, and an invalid loop is refused with nothing applied.
    const loop = { id: 'loop-1', cue: 'بعد الفجر', craving: 'السكينة', routine: 'أذكار الصباح', reward: 'طمأنينة', ifThen: 'إن نسيت فبعد الإفطار', updatedAt: '2026-10-28T10:00:00Z' };
    const looped = { ...anchored, loops: [loop], clientUpdatedAt: T(36) };
    const withLoops = await sync(auth, { since: null, changes: { plans: [looped] } }).expect(200);
    const loopedOut = withLoops.body.data.plans.find((p: { id: string }) => p.id === id);
    expect(JSON.stringify(loopedOut.loops)).toBe(JSON.stringify([loop]));
    expect((await prisma.habitPlan.findUniqueOrThrow({ where: { id } })).loops).toEqual([loop]);
    // An older edit does not overwrite them; a newer one from an older client (no loops) clears them.
    await sync(auth, { since: null, changes: { plans: [{ ...anchored, title: 'stale', clientUpdatedAt: T(35) }] } }).expect(200);
    expect((await prisma.habitPlan.findUniqueOrThrow({ where: { id } })).loops).toEqual([loop]);
    await sync(auth, { since: null, changes: { plans: [{ ...looped, loops: [{ ...loop, routine: '' }], clientUpdatedAt: T(37) }] } }).expect(400);
    await sync(auth, { since: null, changes: { plans: [{ ...looped, loops: [loop, loop], clientUpdatedAt: T(37) }] } }).expect(400);
    const { loops: _loops, ...olderClient } = looped;
    await sync(auth, { since: null, changes: { plans: [{ ...olderClient, clientUpdatedAt: T(38) }] } }).expect(200);
    expect((await prisma.habitPlan.findUniqueOrThrow({ where: { id } })).loops).toBeNull();
  });

  it('round 5: home sections and «الفرائض» sync (settings LWW, marks LWW per day and prayer); old clients get defaults', async () => {
    const { auth, userId } = await register();
    const home = [
      { key: 'sources', visible: true },
      { key: 'wird', visible: false },
    ];
    const first = await sync(auth, {
      since: null,
      changes: {
        settings: { hijriOffset: 0, reminderTimes: [], homeSections: home, fardTracking: true, clientUpdatedAt: T(10) },
        fard: [
          { date: '2026-10-28', prayer: 'fajr', status: 'qada', clientUpdatedAt: T(10) },
          { date: '2026-10-28', prayer: 'dhuhr', status: 'onTime', clientUpdatedAt: T(11) },
        ],
      },
    }).expect(200);
    // jsonb reorders keys; the server returns the canonical order the device sent.
    expect(JSON.stringify(first.body.data.settings.homeSections)).toBe(JSON.stringify(home));
    expect(first.body.data.settings.fardTracking).toBe(true);
    expect(first.body.data.fard).toEqual([
      { date: '2026-10-28', prayer: 'dhuhr', status: 'onTime', clientUpdatedAt: T(11) },
      { date: '2026-10-28', prayer: 'fajr', status: 'qada', clientUpdatedAt: T(10) },
    ]);
    expect(await prisma.fardMark.count({ where: { userId } })).toBe(2);

    // A later clear wins; an older write loses and the winner is echoed back.
    await sync(auth, { since: null, changes: { fard: [{ date: '2026-10-28', prayer: 'fajr', status: null, clientUpdatedAt: T(20) }] } }).expect(200);
    const stale = await sync(auth, {
      since: null,
      changes: { fard: [{ date: '2026-10-28', prayer: 'fajr', status: 'onTime', clientUpdatedAt: T(15) }] },
    }).expect(200);
    expect(stale.body.data.fard.find((m: { prayer: string }) => m.prayer === 'fajr')).toEqual({
      date: '2026-10-28',
      prayer: 'fajr',
      status: null,
      clientUpdatedAt: T(20),
    });

    // «في أول وقتها» (`early`, 2026-12) is stored and echoed like the older statuses: plain text, no migration.
    const early = await sync(auth, {
      since: null,
      changes: { fard: [{ date: '2026-10-28', prayer: 'fajr', status: 'early', clientUpdatedAt: T(25) }] },
    }).expect(200);
    expect(early.body.data.fard.find((m: { prayer: string }) => m.prayer === 'fajr')).toEqual({
      date: '2026-10-28',
      prayer: 'fajr',
      status: 'early',
      clientUpdatedAt: T(25),
    });
    expect(await prisma.fardMark.findFirst({ where: { userId, prayer: 'fajr' } })).toMatchObject({ status: 'early' });

    // An older client's newer settings (no homeSections / fardTracking) set the defaults: last writer wins on the record.
    const old = await sync(auth, { since: null, changes: { settings: { hijriOffset: 1, reminderTimes: [], clientUpdatedAt: T(30) } } }).expect(200);
    expect(old.body.data.settings).toMatchObject({ hijriOffset: 1, homeSections: null, fardTracking: false });

    // Invalid values are refused with nothing applied.
    const bad = await sync(auth, {
      since: null,
      changes: {
        settings: { hijriOffset: 0, homeSections: [{ key: 'nope', visible: true }], clientUpdatedAt: T(40) },
        fard: [{ date: '2026-10-28', prayer: 'asr', status: 'onTime', clientUpdatedAt: T(40) }],
      },
    }).expect(400);
    expect(bad.body.error.code).toBe('PRACTICE_INVALID');
    expect(await prisma.fardMark.count({ where: { userId, prayer: 'asr' } })).toBe(0);
    await sync(auth, { since: null, changes: { fard: [{ date: '2099-01-01', prayer: 'asr', status: 'onTime', clientUpdatedAt: T(40) }] } }).expect(400);

    // Export carries the marks; deleting the account cascades them (covered with the rest below).
    const exported = await request(server()).get('/v1/auth/me/export').set(auth).expect(200);
    expect(exported.body.data.practice.fard).toHaveLength(2);
  });

  it('round 6: minimum / restart, «حال يومي», «قضاء», covering, reciter, reflections and read marks sync; archive ≤ 10', async () => {
    const { auth, userId } = await register();
    const QUOTE = '5671bf91-6335-49b4-9011-61c74dd1c460';
    // Plan ids are global: this test uses its own.
    const PLAN_ID = '88888888-8888-4888-8888-888888888888';
    const qada = { owed: { fajr: 3, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, any: 10 }, perDay: 2, startedOn: '2026-10-20' };
    const settings = {
      hijriOffset: 0,
      reminderTimes: [],
      excusedDays: ['2026-10-28'],
      dayStates: [{ date: '2026-10-27', state: 'busy' }, { date: '2026-10-28', state: 'travel' }],
      qada,
      lightenCovered: false,
      reciter: 'sudais',
      reviewDay: 4,
      clientUpdatedAt: T(10),
    };
    const first = await sync(auth, {
      since: null,
      changes: {
        settings,
        plans: [{ ...PLAN, id: PLAN_ID, amount: 5, minimum: 2, startAmount: 1, restartedOn: '2026-10-28', unitMinutes: 2.5 }],
        reflections: [{ planId: PLAN_ID, date: '2026-10-28', helped: 'صحبة', hard: null, note: 'يوم هادئ', clientUpdatedAt: T(10) }],
        qadaLogs: [{ date: '2026-10-28', prayer: 'fajr', count: 2, clientUpdatedAt: T(10) }],
        reads: [{ quoteId: QUOTE, read: true, clientUpdatedAt: T(10) }],
      },
    }).expect(200);
    const data = first.body.data;
    // jsonb reorders keys; the server returns the canonical order the device sent.
    expect(JSON.stringify(data.settings.qada)).toBe(JSON.stringify(qada));
    // The reason of the excused day («سفر», from an older app) is dropped; the day stays excused.
    expect(data.settings).toMatchObject({ excusedDays: ['2026-10-28'], dayStates: [settings.dayStates[0]], lightenCovered: false, reciter: 'sudais', reviewDay: 4 });
    expect(data.plans[0]).toMatchObject({ minimum: 2, startAmount: 1, restartedOn: '2026-10-28', unitMinutes: 2.5 });
    expect(data.reflections).toEqual([{ planId: PLAN_ID, date: '2026-10-28', helped: 'صحبة', hard: null, note: 'يوم هادئ', clientUpdatedAt: T(10) }]);
    expect(data.qadaLogs).toEqual([{ date: '2026-10-28', prayer: 'fajr', count: 2, clientUpdatedAt: T(10) }]);
    expect(data.reads).toEqual([{ quoteId: QUOTE, read: true, clientUpdatedAt: T(10) }]);

    // Last writer wins per item; an older write loses and the winner is echoed back.
    const stale = await sync(auth, {
      since: null,
      changes: {
        reflections: [{ planId: PLAN_ID, date: '2026-10-28', helped: 'قديم', clientUpdatedAt: T(5) }],
        qadaLogs: [{ date: '2026-10-28', prayer: 'fajr', count: 9, clientUpdatedAt: T(5) }],
        reads: [{ quoteId: QUOTE, read: false, clientUpdatedAt: T(20) }],
      },
    }).expect(200);
    expect(stale.body.data.reflections[0]).toMatchObject({ helped: 'صحبة', clientUpdatedAt: T(10) });
    expect(stale.body.data.qadaLogs[0]).toMatchObject({ count: 2 });
    expect(stale.body.data.reads[0]).toMatchObject({ read: false, clientUpdatedAt: T(20) });
    // A cleared reflection keeps its row (all answers null) so the clearing reaches other devices.
    await sync(auth, { since: null, changes: { reflections: [{ planId: PLAN_ID, date: '2026-10-28', clientUpdatedAt: T(30) }] } }).expect(200);
    expect(await prisma.habitReflection.findUniqueOrThrow({ where: { planId_date: { planId: PLAN_ID, date: new Date('2026-10-28') } } })).toMatchObject({
      helped: null,
      hard: null,
      note: null,
    });

    // A reflection for a plan the user does not own: 404, nothing applied.
    const other = await register();
    await sync(other.auth, {
      since: null,
      changes: { reflections: [{ planId: PLAN_ID, date: '2026-10-28', helped: 'x', clientUpdatedAt: T(40) }] },
    }).expect(404);

    // An older client's newer settings reset the round-6 settings to the defaults (last writer wins on the record).
    const old = await sync(auth, { since: null, changes: { settings: { hijriOffset: 1, reminderTimes: [], clientUpdatedAt: T(50) } } }).expect(200);
    expect(old.body.data.settings).toMatchObject({ dayStates: null, qada: null, lightenCovered: true, reciter: null, reviewDay: null });

    // The archive holds at most 10 plans: an 11th archived plan is refused with nothing applied.
    const plan = (n: number, paused: boolean) => ({
      ...PLAN,
      id: `77777777-7777-4777-8777-${String(n).padStart(12, '0')}`,
      ...(paused ? { pausedOn: '2026-10-28' } : {}),
      clientUpdatedAt: T(1),
    });
    await sync(auth, { since: null, changes: { plans: Array.from({ length: 10 }, (_, i) => plan(i, true)) } }).expect(200);
    const full = await sync(auth, { since: null, changes: { plans: [plan(10, true)] } }).expect(422);
    expect(full.body.error.code).toBe('PRACTICE_LIMIT_REACHED');
    expect(await prisma.habitPlan.count({ where: { userId, pausedOn: { not: null } } })).toBe(10);
    // Unarchived plans and edits of archived ones still pass.
    await sync(auth, { since: null, changes: { plans: [plan(11, false), { ...plan(0, true), title: 'renamed', clientUpdatedAt: T(2) }] } }).expect(200);

    // Export carries the round-6 data.
    const exported = await request(server()).get('/v1/auth/me/export').set(auth).expect(200);
    expect(exported.body.data.practice).toMatchObject({ qadaLogs: [{ count: 2 }], reads: [{ quoteId: QUOTE, read: false }] });
    expect(exported.body.data.practice.reflections).toHaveLength(1);
  });

  it('round 10: the gender survives an older app, and the reason of an excused day is stored and served nowhere', async () => {
    const { auth, userId } = await register();
    const base = { hijriOffset: 0, reminderTimes: [], excusedDays: ['2026-12-20'] };
    const shari = [{ date: '2026-12-20', state: 'shari' }];
    await sync(auth, { since: null, changes: { settings: { ...base, gender: 'female', dayStates: shari, clientUpdatedAt: T(10) } } }).expect(200);
    const old = await sync(auth, { since: null, changes: { settings: { ...base, hijriOffset: 1, clientUpdatedAt: T(20) } } }).expect(200);
    expect(old.body.data.settings).toMatchObject({ hijriOffset: 1, gender: 'female', excusedDays: ['2026-12-20'], dayStates: null });
    const exported = await request(server()).get('/v1/auth/me/export').set(auth).expect(200);
    expect(JSON.stringify(exported.body)).not.toContain('shari');
    expect(JSON.stringify(await prisma.practiceSettings.findUnique({ where: { userId } }))).not.toContain('shari');
    // A reason stored before this rule stays in the row, and is not served; the day is still excused.
    await prisma.practiceSettings.update({ where: { userId }, data: { dayStates: [{ date: '2026-12-20', state: 'sick' }] } });
    const pulled = await sync(auth, { since: null, changes: {} }).expect(200);
    expect(pulled.body.data.settings).toMatchObject({ excusedDays: ['2026-12-20'], dayStates: null });
    const after = await request(server()).get('/v1/auth/me/export').set(auth).expect(200);
    expect(JSON.stringify(after.body.data.practice.settings)).not.toContain('sick');
    const cleared = await sync(auth, { since: null, changes: { settings: { ...base, gender: null, clientUpdatedAt: T(30) } } }).expect(200);
    expect(cleared.body.data.settings.gender).toBeNull();
  });

  it('round 10: a made-up day and a return survive an older app while they still go with the amount', async () => {
    const { auth } = await register();
    const plan = { ...PLAN, id: 'a1010101-8888-4888-8888-888888888888', clientUpdatedAt: T(1) };
    const log = (extra: object) => ({ planId: plan.id, date: '2026-10-27', amount: 0, correctedAt: T(10), ...extra });
    const send = async (extra: object) => {
      const res = await sync(auth, { since: null, changes: { plans: [plan], logs: [log(extra)] } }).expect(200);
      return res.body.data.logs[0];
    };
    const back = { on: '2026-10-28', by: 'deed-tawba' };
    expect(await send({ madeUp: null })).not.toHaveProperty('madeUp');
    // The same correction, from the copy that knows the return.
    expect((await send({ madeUp: back })).madeUp).toEqual(back);
    // An older build: the same entry again, then a newer one with no such key.
    expect((await send({})).madeUp).toEqual(back);
    expect((await send({ correctedAt: T(20) })).madeUp).toEqual(back);
    // It counts the day as kept: a return no longer goes with it.
    expect(await send({ amount: 1, correctedAt: T(30) })).not.toHaveProperty('madeUp');
    expect((await send({ amount: 1, correctedAt: T(40), madeUp: { on: '2026-10-28' } })).madeUp).toEqual({ on: '2026-10-28' });
    expect((await send({ amount: 2, correctedAt: T(50) })).madeUp).toEqual({ on: '2026-10-28' });
    expect(await send({ amount: 2, correctedAt: T(55), madeUp: null })).not.toHaveProperty('madeUp');
    expect(await send({ correctedAt: T(59) })).toMatchObject({ amount: 0 });
  });

  it('round 10: only the admin reaches the numbers of the method; everyone reads what is in force', async () => {
    const path = '/v1/admin/practice-method';
    const inForce = async () => (await request(server()).get('/v1/practice/method').expect(200)).body.data;
    const config = { ...DEFAULT_METHOD_CONFIG, usualDeedShare: 0.7, graceDays: 5 };
    const user = await userAuthHeaders(app);
    await request(server()).get(path).expect(401);
    await request(server()).patch(path).send({ config }).expect(401);
    await request(server()).get(path).set(user).expect(403);
    await request(server()).patch(path).set(user).send({ config }).expect(403);
    expect(await inForce()).toEqual({ ...DEFAULT_METHOD_CONFIG });

    const admin = await adminAuthHeaders(app);
    const refused = await request(server()).patch(path).set(admin).send({ config: { ...config, usualDeedShare: 1.2 } }).expect(400);
    expect(refused.body.error.code).toBe('PRACTICE_METHOD_INVALID');
    expect(await inForce()).toEqual({ ...DEFAULT_METHOD_CONFIG });
    await request(server()).patch(path).set(admin).send({ config }).expect(200);
    expect(await inForce()).toEqual(config);
    await prisma.practiceMethodSettings.deleteMany();
  });

  it('round 8: «قضاء الصيام» syncs with the settings; an older app that omits it keeps it', async () => {
    const { auth } = await register();
    const record = { owed: 10, done: 3, startedOn: '2026-12-21' };
    const base = { hijriOffset: 0, reminderTimes: [] };
    const first = await sync(auth, { since: null, changes: { settings: { ...base, fastingQada: record, clientUpdatedAt: T(10) } } }).expect(200);
    // jsonb reorders keys; the server returns the canonical order the device sent.
    expect(JSON.stringify(first.body.data.settings.fastingQada)).toBe(JSON.stringify(record));
    // An older app build's newer settings: its own fields win, the record stays.
    const old = await sync(auth, { since: null, changes: { settings: { ...base, hijriOffset: 1, clientUpdatedAt: T(20) } } }).expect(200);
    expect(old.body.data.settings).toMatchObject({ hijriOffset: 1, fastingQada: record });
    // An older write loses; null from a current client removes it.
    await sync(auth, { since: null, changes: { settings: { ...base, fastingQada: { ...record, done: 9 }, clientUpdatedAt: T(5) } } }).expect(200);
    const removed = await sync(auth, { since: null, changes: { settings: { ...base, fastingQada: null, clientUpdatedAt: T(30) } } }).expect(200);
    expect(removed.body.data.settings.fastingQada).toBeNull();
    await sync(auth, { since: null, changes: { settings: { ...base, fastingQada: { ...record, done: 11 }, clientUpdatedAt: T(40) } } }).expect(400);
  });

  it('cycle 2 (ر4): at most the newest 60 excused and «حال يومي» days are kept and served, what older apps accept', async () => {
    const { auth } = await register();
    const dates = Array.from({ length: 100 }, (_, i) => new Date(Date.UTC(2026, 6, 1 + i)).toISOString().slice(0, 10));
    const states = dates.map((date) => ({ date, state: 'busy' }));
    const base = { hijriOffset: 0, reminderTimes: [] };
    const res = await sync(auth, { since: null, changes: { settings: { ...base, excusedDays: dates, dayStates: states, clientUpdatedAt: T(10) } } }).expect(200);
    expect(res.body.data.settings.excusedDays).toEqual(dates.slice(40));
    expect(res.body.data.settings.dayStates).toEqual(states.slice(40));
  });

  it('export carries practice data and the vault ciphertext; DELETE /auth/me cascades all of it', async () => {
    const { email, password, userId, auth, refreshToken } = await register();
    await sync(auth, {
      since: null,
      changes: {
        settings: { hijriOffset: 0, reminderTimes: [], clientUpdatedAt: T(0) },
        plans: [{ ...PLAN, id: '55555555-5555-4555-8555-555555555555' }],
        logs: [{ planId: '55555555-5555-4555-8555-555555555555', date: '2026-10-28', amount: 1 }],
        relatives: [{ ...RELATIVE, id: '66666666-6666-4666-8666-666666666666' }],
        contacts: [{ relativeId: '66666666-6666-4666-8666-666666666666', date: '2026-10-20' }],
      },
    }).expect(200);
    await request(server()).put('/v1/me/sin-vault').set(auth).send({ ...VAULT, version: 0 }).expect(200);
    await request(server()).post('/v1/favorites').set(auth).send({ quoteId: SEED_VERSE }).expect(201);

    const exported = await request(server()).get('/v1/auth/me/export').set(auth).expect(200);
    expect(exported.body.data).toMatchObject({
      exportedAt: expect.any(String),
      user: { id: userId, email, displayName: 'Test User', createdAt: expect.any(String) },
      favorites: [{ quoteId: SEED_VERSE, createdAt: expect.any(String) }],
      practice: {
        settings: { hijriOffset: 0, reminderTimes: [] },
        plans: [{ id: '55555555-5555-4555-8555-555555555555', title: 'Duha' }],
        logs: [{ planId: '55555555-5555-4555-8555-555555555555', date: '2026-10-28', amount: 1 }],
        relatives: [{ id: '66666666-6666-4666-8666-666666666666', name: 'خالتي' }],
        contacts: [{ relativeId: '66666666-6666-4666-8666-666666666666', date: '2026-10-20', deleted: false }],
      },
      sinVault: { ...VAULT, version: 1 },
    });
    expect(JSON.stringify(exported.body)).not.toMatch(/passwordHash|argon2/);
    expect(exported.headers['cache-control']).toBe('private, no-store');
    expect(exported.headers['content-disposition']).toBe('attachment; filename="thekra-export.json"');

    const wrong = await request(server()).delete('/v1/auth/me').set(auth).send({ password: 'not-my-password' }).expect(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    await request(server()).delete('/v1/auth/me').set(auth).send({}).expect(400);
    const deleted = await request(server()).delete('/v1/auth/me').set(auth).send({ password }).expect(204);
    expect(deleted.text).toBe('');

    const where = { userId };
    expect(await prisma.user.count({ where: { id: userId } })).toBe(0);
    expect(await prisma.favorite.count({ where })).toBe(0);
    expect(await prisma.practiceSettings.count({ where })).toBe(0);
    expect(await prisma.habitPlan.count({ where })).toBe(0);
    expect(await prisma.habitLog.count({ where: { planId: '55555555-5555-4555-8555-555555555555' } })).toBe(0);
    expect(await prisma.relative.count({ where })).toBe(0);
    expect(await prisma.relativeContact.count({ where: { relativeId: '66666666-6666-4666-8666-666666666666' } })).toBe(0);
    expect(await prisma.sinVault.count({ where })).toBe(0);

    // The account is gone, so its access token stops at the guard (round 10: JwtStrategy reads the account).
    expect((await request(server()).get('/v1/me/practice').set(auth).expect(401)).body.error.code).toBe('UNAUTHENTICATED');
    await sync(auth, { since: null, changes: { plans: [PLAN] } }).expect(401);
    await request(server()).get('/v1/me/sin-vault').set(auth).expect(401);
    await request(server()).put('/v1/me/sin-vault').set(auth).send({ ...VAULT, version: 0 }).expect(401);
    await request(server()).get('/v1/auth/me/export').set(auth).expect(401);
    await request(server()).delete('/v1/auth/me').set(auth).send({ password }).expect(401);
    await request(server()).post('/v1/auth/login').send({ email, password }).expect(401);
    await request(server()).post('/v1/auth/refresh').send({ refreshToken }).expect(401);
  });
});
