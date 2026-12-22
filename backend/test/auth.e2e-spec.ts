/**
 * E2E spec for auth endpoints (phase 4).
 * Tests endpoints #19–#23: register, login, refresh, me, logout.
 *
 * Decisions verified:
 * - Unknown email and wrong password produce identical 401 INVALID_CREDENTIALS
 * - Register returns 409 EMAIL_ALREADY_REGISTERED on duplicate
 * - Refresh issues a new token pair (rotating refresh); the old token is revoked, its reuse revokes the family,
 *   logout revokes the family (round 9, W1-4)
 * - /auth/me requires a valid access token
 * - 401 vs 403 distinction: 401 on missing token, 403 on wrong role
 */

import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { seedTestFixtures, TEST_PASSWORD } from './fixtures/seed-test-fixtures.js';
import { truncateAll } from './helpers/reset-db.js';
import { closeTestApp, createTestApp } from './helpers/test-app.js';

describe('Auth endpoints (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await truncateAll(prisma);
    await seedTestFixtures();
  });

  afterAll(async () => {
    await closeTestApp(app);
  });

  // ── §1 Register ──────────────────────────────────────────────────────────

  describe('POST /v1/auth/register', () => {
    it('201 with tokens on valid input', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({
          email: 'newuser@example.com',
          password: 'securepassword123',
          displayName: 'New User',
        })
        .expect(201);

      expect(res.body.data).toMatchObject({
        user: {
          email: 'newuser@example.com',
          displayName: 'New User',
          role: 'USER',
        },
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        expiresIn: expect.any(Number),
      });
      // passwordHash must never appear in the response
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.passwordHash).toBeUndefined();
    });

    it('normalises email to lowercase', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({ email: 'UPPERCASE@EXAMPLE.COM', password: 'securepassword123', displayName: 'Test User' })
        .expect(201);
      expect(res.body.data.user.email).toBe('uppercase@example.com');
    });

    it('409 EMAIL_ALREADY_REGISTERED on duplicate email', async () => {
      // Register once
      await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({ email: 'duplicate@example.com', password: 'securepassword123', displayName: 'Test User' })
        .expect(201);

      // Register again
      const res = await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({ email: 'duplicate@example.com', password: 'securepassword123', displayName: 'Test User' })
        .expect(409);

      expect(res.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    });

    it('400 VALIDATION_FAILED when password too short', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({ email: 'short@example.com', password: 'short', displayName: 'Test User' })
        .expect(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('400 VALIDATION_FAILED when the name is missing or blank (the name is required)', async () => {
      for (const body of [
        { email: 'noname@example.com', password: 'securepassword123' },
        { email: 'noname@example.com', password: 'securepassword123', displayName: '   ' },
      ]) {
        const res = await request(app.getHttpServer()).post('/v1/auth/register').send(body).expect(400);
        expect(res.body.error.code).toBe('VALIDATION_FAILED');
      }
    });

    it('400 VALIDATION_FAILED when email missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/register')
        .send({ password: 'securepassword123' })
        .expect(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });
  });

  // ── §2 Login ─────────────────────────────────────────────────────────────

  describe('POST /v1/auth/login', () => {
    it('200 with tokens on valid credentials', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'e2e-user@thekra.test', password: TEST_PASSWORD })
        .expect(200);

      expect(res.body.data).toMatchObject({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        expiresIn: expect.any(Number),
      });
    });

    it('401 INVALID_CREDENTIALS on wrong password', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'e2e-user@thekra.test', password: 'wrongpasswordhere' })
        .expect(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('401 INVALID_CREDENTIALS on unknown email (same code as wrong password)', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'nobody@nowhere.com', password: 'wrongpasswordhere' })
        .expect(401);
      // Must be identical code — timing oracle prevention
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  // ── §3 Refresh ────────────────────────────────────────────────────────────

  describe('POST /v1/auth/refresh', () => {
    it('200 with new token pair on valid refresh token (rotating)', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'e2e-user@thekra.test', password: TEST_PASSWORD })
        .expect(200);

      const { refreshToken } = loginRes.body.data;

      const refreshRes = await request(app.getHttpServer())
        .post('/v1/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(refreshRes.body.data).toMatchObject({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        expiresIn: expect.any(Number),
      });
      // Mobile-style body refresh rotates the refresh token (jti makes each unique).
      expect(refreshRes.body.data.refreshToken).not.toBe(refreshToken);
    });

    const loginTokens = async () =>
      (
        await request(app.getHttpServer())
          .post('/v1/auth/login')
          .send({ email: 'e2e-user@thekra.test', password: TEST_PASSWORD })
          .expect(200)
      ).body.data as { accessToken: string; refreshToken: string };
    const refresh = (refreshToken: string) =>
      request(app.getHttpServer()).post('/v1/auth/refresh').send({ refreshToken });
    /** Moves rotations out of the parallel-load grace, as if they happened `ms` ago (a minute by default). */
    const ageRotations = (ms = 60_000) =>
      prisma.refreshToken.updateMany({
        where: { replacedAt: { gt: new Date(1000) } },
        data: { replacedAt: new Date(Date.now() - ms) },
      });

    it('the same token twice after its successor was used: 401, and the whole family is revoked', async () => {
      const { refreshToken } = await loginTokens();
      const rotated = (await refresh(refreshToken).expect(200)).body.data.refreshToken as string;
      const third = (await refresh(rotated).expect(200)).body.data.refreshToken as string;
      await ageRotations();
      const reused = await refresh(refreshToken).expect(401);
      expect(reused.body.error.code).toBe('INVALID_REFRESH_TOKEN');
      await refresh(third).expect(401);
    });

    it('a lost answer: the old token again, its successor never used, refreshes; the lost successor is retired', async () => {
      const { refreshToken } = await loginTokens();
      const lost = (await refresh(refreshToken).expect(200)).body.data.refreshToken as string;
      await ageRotations();
      const next = (await refresh(refreshToken).expect(200)).body.data.refreshToken as string;
      await refresh(next).expect(200);
      await ageRotations();
      await refresh(lost).expect(401);
    });

    it('a lost answer is taken only within two minutes of the rotation', async () => {
      const { refreshToken } = await loginTokens();
      await refresh(refreshToken).expect(200);
      await ageRotations(5 * 60_000);
      await refresh(refreshToken).expect(401);
    });

    it('a lost answer is taken once per family', async () => {
      const { refreshToken } = await loginTokens();
      await refresh(refreshToken).expect(200);
      await ageRotations();
      const second = (await refresh(refreshToken).expect(200)).body.data.refreshToken as string;
      await refresh(second).expect(200);
      await ageRotations();
      await refresh(second).expect(401);
    });

    it('a spent token with no successor at all is reuse', async () => {
      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'e2e-user@thekra.test' } });
      const jti = randomUUID();
      const familyId = randomUUID();
      const minuteAgo = new Date(Date.now() - 60_000);
      await prisma.refreshToken.create({
        data: { jti, familyId, userId: user.id, expiresAt: new Date(Date.now() + 3_600_000), revokedAt: minuteAgo, replacedAt: minuteAgo },
      });
      const token = app.get(JwtService).sign(
        { sub: user.id, email: user.email, role: user.role, jti, fam: familyId },
        { secret: process.env['JWT_REFRESH_SECRET'] ?? 'thekra-refresh-secret-change-in-production', expiresIn: 3600 },
      );
      await refresh(token).expect(401);
    });

    it('two page loads refreshing with one token at the same moment both succeed', async () => {
      const { refreshToken } = await loginTokens();
      await refresh(refreshToken).expect(200);
      await refresh(refreshToken).expect(200);
    });

    it('logout with the access token (the app) revokes the session', async () => {
      const { accessToken, refreshToken } = await loginTokens();
      await request(app.getHttpServer()).post('/v1/auth/logout').set('Authorization', `Bearer ${accessToken}`).expect(204);
      await refresh(refreshToken).expect(401);
    });

    it('logout with the refresh token (the site) revokes the session, within the grace too', async () => {
      const { refreshToken } = await loginTokens();
      const rotated = (await refresh(refreshToken).expect(200)).body.data.refreshToken as string;
      await request(app.getHttpServer()).post('/v1/auth/logout').send({ refreshToken: rotated }).expect(204);
      await refresh(rotated).expect(401);
      await refresh(refreshToken).expect(401);
    });

    /** A refresh token exactly as production signs it before this deploy (origin/main `issueTokens`): a jti, no family. */
    const productionToken = async (withJti = true) => {
      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'e2e-user@thekra.test' } });
      const claims = { sub: user.id, email: user.email, role: user.role };
      return app.get(JwtService).sign(withJti ? { ...claims, jti: randomUUID() } : claims, {
        secret: process.env['JWT_REFRESH_SECRET'] ?? 'thekra-refresh-secret-change-in-production',
        expiresIn: 30 * 24 * 3600,
      });
    };

    describe('tokens signed before the deploy (members stay signed in)', () => {
      it('a production token (jti, no family) refreshes, and the app that saves the rotated token goes on', async () => {
        const legacy = await productionToken();
        const next = (await refresh(legacy).expect(200)).body.data.refreshToken as string;
        expect(next).not.toBe(legacy);
        const after = (await refresh(next).expect(200)).body.data.refreshToken as string;
        await refresh(after).expect(200);
      });

      it('two tabs refreshing with one production token at the same moment both succeed', async () => {
        const legacy = await productionToken();
        await refresh(legacy).expect(200);
        await refresh(legacy).expect(200);
      });

      it('an app closed before it saved the rotated token refreshes with the production token again', async () => {
        const legacy = await productionToken();
        await refresh(legacy).expect(200);
        await ageRotations();
        const next = (await refresh(legacy).expect(200)).body.data.refreshToken as string;
        await refresh(next).expect(200);
      });

      it('a production token used again after its successor was used is refused, and the family revoked', async () => {
        const legacy = await productionToken();
        const next = (await refresh(legacy).expect(200)).body.data.refreshToken as string;
        const third = (await refresh(next).expect(200)).body.data.refreshToken as string;
        await ageRotations();
        await refresh(legacy).expect(401);
        await refresh(third).expect(401);
      });

      it('logout with a production token: it no longer refreshes', async () => {
        const legacy = await productionToken();
        await request(app.getHttpServer()).post('/v1/auth/logout').send({ refreshToken: legacy }).expect(204);
        await refresh(legacy).expect(401);
      });

      it('logout with a production token already spent revokes the session it opened', async () => {
        const legacy = await productionToken();
        const next = (await refresh(legacy).expect(200)).body.data.refreshToken as string;
        await request(app.getHttpServer()).post('/v1/auth/logout').send({ refreshToken: legacy }).expect(204);
        await refresh(next).expect(401);
      });

      it('a token from before jti (no jti, no family) still refreshes, into a tracked family', async () => {
        const next = (await refresh(await productionToken(false)).expect(200)).body.data.refreshToken as string;
        await refresh(next).expect(200);
      });
    });

    it('401 INVALID_REFRESH_TOKEN on garbage token', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/refresh')
        .send({ refreshToken: 'garbage.token.here' })
        .expect(401);
      expect(res.body.error.code).toBe('INVALID_REFRESH_TOKEN');
    });

    it('401 INVALID_REFRESH_TOKEN when access token used as refresh token', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'e2e-user@thekra.test', password: TEST_PASSWORD })
        .expect(200);
      const { accessToken } = loginRes.body.data;

      // Access token is signed with different secret → must fail
      const res = await request(app.getHttpServer())
        .post('/v1/auth/refresh')
        .send({ refreshToken: accessToken })
        .expect(401);
      expect(res.body.error.code).toBe('INVALID_REFRESH_TOKEN');
    });
  });

  // ── §4 Me ─────────────────────────────────────────────────────────────────

  describe('GET /v1/auth/me', () => {
    it('200 with user info when authenticated', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'e2e-user@thekra.test', password: TEST_PASSWORD })
        .expect(200);
      const { accessToken } = loginRes.body.data;

      const res = await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body.data).toMatchObject({
        email: 'e2e-user@thekra.test',
        role: 'USER',
        favoriteCount: expect.any(Number),
      });
      expect(res.body.data.passwordHash).toBeUndefined();
    });

    it('401 UNAUTHENTICATED without token', async () => {
      const res = await request(app.getHttpServer()).get('/v1/auth/me').expect(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('401 UNAUTHENTICATED with garbage token', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('Authorization', 'Bearer garbage.token')
        .expect(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });
  });

  // ── §5 Logout ─────────────────────────────────────────────────────────────

  describe('POST /v1/auth/logout', () => {
    it('204 when authenticated', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'e2e-user@thekra.test', password: TEST_PASSWORD })
        .expect(200);
      const { accessToken } = loginRes.body.data;

      await request(app.getHttpServer())
        .post('/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(204);
    });

    it('204 without any token (nothing to revoke; the client signs out anyway)', async () => {
      await request(app.getHttpServer()).post('/v1/auth/logout').expect(204);
    });
  });

  // ── §6 Admin role check ───────────────────────────────────────────────────

  describe('Admin role: 401 vs 403 distinction', () => {
    it('401 UNAUTHENTICATED when no token on admin route', async () => {
      const res = await request(app.getHttpServer()).post('/v1/admin/sins').expect(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('403 FORBIDDEN when USER role hits admin route', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'e2e-user@thekra.test', password: TEST_PASSWORD })
        .expect(200);
      const { accessToken } = loginRes.body.data;

      const res = await request(app.getHttpServer())
        .post('/v1/admin/sins')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Test', nameAr: 'اختبار', slug: 'test-role-check' })
        .expect(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('401 on admin routes once the account\'s tokenVersion moved (reuse caught, or a demotion)', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'e2e-admin@thekra.test', password: TEST_PASSWORD })
        .expect(200);
      const { accessToken } = loginRes.body.data;
      await prisma.user.update({ where: { email: 'e2e-admin@thekra.test' }, data: { tokenVersion: { increment: 1 } } });
      const res = await request(app.getHttpServer())
        .post('/v1/admin/sins')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Version', nameAr: 'نسخة', slug: 'auth-test-token-version' })
        .expect(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('ADMIN user can access admin routes', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'e2e-admin@thekra.test', password: TEST_PASSWORD })
        .expect(200);
      const { accessToken } = loginRes.body.data;

      // POST /admin/sins with valid body should succeed (201 or 409 on existing slug)
      const res = await request(app.getHttpServer())
        .post('/v1/admin/sins')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Auth Test Sin',
          nameAr: 'خطيئة اختبار المصادقة',
          slug: 'auth-test-sin-role',
        });
      expect([201, 409]).toContain(res.status);
    });
  });
});
