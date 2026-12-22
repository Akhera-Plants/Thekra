/**
 * E2E spec for rate limiting.
 *
 * The other suites run with throttling skipped (NODE_ENV=test). This one opts
 * back in with THROTTLE_IN_TEST=true, so it exercises the real global
 * ThrottlerGuard (APP_GUARD) and the stricter per-route limits.
 * Each createTestApp() call has its own in-memory throttler storage.
 *
 * W1-1 (round 9): the site's /api/auth/* handlers reach the API from one Vercel function, so they pass the
 * visitor's IP in X-Thekra-Client-IP with AUTH_PROXY_SECRET. The limiter trusts that header only with the
 * right secret, and sign-in has a second limit per email.
 */

import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { closeTestApp, createTestApp } from './helpers/test-app.js';

describe('Rate limiting (e2e)', () => {
  let app: INestApplication<App>;
  const previous = process.env['THROTTLE_IN_TEST'];
  const previousSecret = process.env['AUTH_PROXY_SECRET'];
  const secret = 'e2e-auth-proxy-secret';
  const fromVisitor = (ip: string, sentSecret = secret) => ({
    'X-Thekra-Client-IP': ip,
    'X-Thekra-Proxy-Secret': sentSecret,
  });

  beforeAll(async () => {
    process.env['THROTTLE_IN_TEST'] = 'true';
    process.env['AUTH_PROXY_SECRET'] = secret;
    ({ app } = await createTestApp());
  });

  afterAll(async () => {
    await closeTestApp(app);
    if (previous === undefined) delete process.env['THROTTLE_IN_TEST'];
    else process.env['THROTTLE_IN_TEST'] = previous;
    if (previousSecret === undefined) delete process.env['AUTH_PROXY_SECRET'];
    else process.env['AUTH_PROXY_SECRET'] = previousSecret;
  });

  it('POST /v1/auth/login → 429 after 5 attempts per minute', async () => {
    const server = app.getHttpServer();
    const body = { email: 'nobody@thekra.test', password: 'wrong-password' };
    for (let i = 0; i < 5; i++) {
      await request(server).post('/v1/auth/login').send(body).expect(401);
    }
    const res = await request(server).post('/v1/auth/login').send(body).expect(429);
    expect(res.headers['retry-after']).toBeDefined();
  });

  it('visitors behind the signed site proxy do not share the sign-in limit', async () => {
    const server = app.getHttpServer();
    const body = { email: 'proxy-visitor@thekra.test', password: 'wrong-password' };
    for (let i = 0; i < 5; i++) {
      await request(server).post('/v1/auth/login').set(fromVisitor('203.0.113.10')).send(body).expect(401);
    }
    await request(server).post('/v1/auth/login').set(fromVisitor('203.0.113.10')).send(body).expect(429);
    await request(server).post('/v1/auth/login').set(fromVisitor('198.51.100.20')).send(body).expect(401);
  });

  it('ignores the client-IP header when the secret is wrong', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < 5; i++) {
      const res = await request(server)
        .post('/v1/auth/register')
        .set(fromVisitor(`192.0.2.${i + 1}`, 'not-the-secret'))
        .send({});
      expect(res.status).not.toBe(429);
    }
    await request(server).post('/v1/auth/register').set(fromVisitor('192.0.2.99', 'not-the-secret')).send({}).expect(429);
  });

  it('POST /v1/auth/login → 429 after 10 attempts on one email from many addresses', async () => {
    const server = app.getHttpServer();
    const body = { email: 'One-Account@thekra.test', password: 'wrong-password' };
    for (let i = 0; i < 10; i++) {
      await request(server).post('/v1/auth/login').set(fromVisitor(`100.64.0.${i + 1}`)).send(body).expect(401);
    }
    const sameAccount = { ...body, email: ' one-account@THEKRA.test ' };
    await request(server).post('/v1/auth/login').set(fromVisitor('100.64.1.1')).send(sameAccount).expect(429);
    const otherAccount = { ...body, email: 'another-account@thekra.test' };
    await request(server).post('/v1/auth/login').set(fromVisitor('100.64.1.1')).send(otherAccount).expect(401);
  });

  it('POST /v1/quotes/:id/reports → 429 after 5 reports per minute', async () => {
    const server = app.getHttpServer();
    const url = `/v1/quotes/${randomUUID()}/reports`;
    for (let i = 0; i < 5; i++) {
      const res = await request(server).post(url).send({ reason: 'TEXT' });
      expect(res.status).not.toBe(429);
    }
    await request(server).post(url).send({ reason: 'TEXT' }).expect(429);
  });

  it('public routes share the global 120/min limit', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < 120; i++) {
      const res = await request(server).get('/health');
      expect(res.status).toBe(200);
    }
    await request(server).get('/health').expect(429);
  });
});
