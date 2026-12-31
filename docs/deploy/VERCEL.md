# Deploy Thekra on Vercel + Neon (owner steps)

Hobby plan is fine for **non-commercial** personal use. Two Vercel projects share this
monorepo; Postgres lives on Neon (Vercel Marketplace).

The API does **not** use Vercel's zero-config `nestjs` preset. It ships as one Node.js
Vercel Function (`backend/api/index.mjs`) that serves a pre-built esbuild bundle of the
Nest app, because the preset deploys `node_modules` unbundled and crashes on Nest 12
(see [§ Why the API is bundled](#why-the-api-is-bundled-requireesm)). If a deploy fails on
native modules (`argon2`) or the 250 MB Function limit, host the API on
[Render free](https://render.com/) instead and keep only the frontend on Vercel — see § Fallback.

## 1. Neon via Vercel Marketplace

1. In the Vercel dashboard → **Storage** / Marketplace → create **Neon Postgres**.
2. Copy both connection strings from Neon:
   - **Pooled** (host contains `-pooler`) → `DATABASE_URL`
   - **Direct** (no pooler) → `DIRECT_URL`
3. Keep them handy for both projects and for `scripts/release-db.sh push` (direct URL only).

## 2. Import the repo twice

Create **two** Vercel projects from the same GitHub repo:

| Project   | Root Directory | Framework preset | Notes |
| --------- | -------------- | ---------------- | ----- |
| `thekra-web` | `frontend`  | Next.js          | Uses `frontend/vercel.json` |
| `thekra-api` | `backend`   | Other            | Uses `backend/vercel.json` (`framework: null`; `prisma migrate deploy` in build). If the project still says NestJS, `vercel.json` overrides it. |

Enable **Include source files outside of the Root Directory** on both (pnpm workspace).

**Only `main` deploys** (owner, 2026-12-21): both `vercel.json` files set `"git": { "deploymentEnabled": { "main": true, "**": false } }`, so no other branch gets a preview build. Why: the API build runs `prisma migrate deploy` against the production database, so a preview of an unmerged branch applied that branch's migrations to production; the previews also used up the Hobby daily build limit. `ignoreCommand` is not used, because a build it cancels still counts toward that limit. A branch still on an older `vercel.json` (without this key) keeps deploying until it merges `main`.

Node: set **Node.js 24.x** (matches root `engines`) in each project’s Settings → General.

## 3. Environment variables

### Frontend (`thekra-web`)

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Production API origin, **no** trailing slash: `https://thekra.vercel.app` |
| `AUTH_PROXY_SECRET` | Same value as on the API project (below). Server-only: never prefix it with `NEXT_PUBLIC_`. |

### Backend (`thekra-api`)

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** URL |
| `DIRECT_URL` | Neon **direct** URL (migrations) |
| `JWT_ACCESS_SECRET` | Long random secret (required in production) |
| `JWT_REFRESH_SECRET` | Different long random secret |
| `CORS_ORIGINS` | Browser origins allowed to call the API, comma-separated — paste the value below |
| `AUTH_PROXY_SECRET` | Long random secret, the same on both projects (`openssl rand -hex 32`). The site's `/api/auth/*` handlers send it with the visitor's IP, and the API's sign-in limits count per visitor only when it matches. Without it every sign-in through the site shares one limit (5 a minute), so one person can block sign-in for everyone. **Set it before deploying:** with `NODE_ENV=production` the API warns at boot when it is missing (it still starts, with the shared limit); the site warns once in its logs when it is missing, and the API warns once when a visitor address arrives with no matching secret. |
| `NODE_ENV` | `production` |
| `PORT` | Optional; Vercel sets this |

Optional: `ACCESS_TTL`, `REFRESH_TTL`, `LOG_LEVEL`, `VARIETY_SCORE_FLOOR` — see `backend/.env.example`.

`BETA_NOTES_OPEN` (optional, default `true`): set it to `false` and redeploy the API to stop testers' notes from every
device (new notes, edits and screenshots answer 403 `NOTES_CLOSED`). Stored notes and the admin desk are not touched.

#### `CORS_ORIGINS` (production value)

**Built in since 2026-10-23:** `https://thekra-web.vercel.app` and the `thekra-web-*` preview pattern are always
allowed (`BUILT_IN_CORS_ORIGINS` in `backend/src/config/cors-origins.ts`), so the live site works even when this
variable is missing. Use `CORS_ORIGINS` only to *add* origins (localhost, a future custom domain).

Paste exactly, then redeploy the API (env changes apply to new deployments only):

```
https://thekra-web.vercel.app,https://thekra-web-*-almekdadmohammadgmailcoms-projects.vercel.app,http://localhost:3000
```

| Entry | Allows |
| --- | --- |
| `https://thekra-web.vercel.app` | The production site. Exact match. |
| `https://thekra-web-*-almekdadmohammadgmailcoms-projects.vercel.app` | `thekra-web` preview deployments (`…-git-<branch>-…`, `…-<hash>-…`). The `*` matches `[a-z0-9-]+` only: no dot, slash, port or scheme change, so `https://thekra-web-x.vercel.app.evil.com` and `http://…` do not match. |
| `http://localhost:3000` | **Temporary.** Lets `pnpm dev:web:prod-api` ([LOCAL_DEV.md](../build/LOCAL_DEV.md)) make browser-side calls to production. Any page served from your own `localhost:3000` is trusted by the API, so remove this entry (and redeploy) once that mode is no longer needed. |

Rules (enforced in `backend/src/config/cors-origins.ts`): each entry is an exact origin
(`scheme://host[:port]`, lowercase, no trailing slash) or one pattern with a single `*` in the
leftmost host label. A bare `*`, `null`, a whole-label `*.vercel.app`, or a malformed entry
makes the API **fail at boot** (every request fails; the error names the bad entry),
because the API answers with `Access-Control-Allow-Credentials: true`. Empty entries are
skipped. Requests without an `Origin` header (server-side rendering, curl) are unaffected.
Without a matching entry, browser-side calls (topic tabs, «عرض المزيد», theme chips) are
blocked; server-rendered pages still load.

Residual risk of the pattern: it trusts any host on `vercel.app` with that name shape. Vercel
hands out `<project>.vercel.app` names first come, first served; whether it would give another
account a name ending in this team's `-almekdadmohammadgmailcoms-projects` suffix is not
verified. The API authenticates with bearer tokens, not cookies, so a hostile origin that
matched could read only what is already public. On a custom domain, prefer exact origins.

Verify after the redeploy:

```bash
for o in https://thekra-web.vercel.app \
         https://thekra-web-git-master-almekdadmohammadgmailcoms-projects.vercel.app \
         http://localhost:3000 https://evil.example; do
  echo "== $o"; curl -si -X OPTIONS https://thekra.vercel.app/v1/sins \
    -H "Origin: $o" -H 'Access-Control-Request-Method: GET' | grep -i '^access-control-allow'
done
```

The first three print `access-control-allow-origin: <origin>` and
`access-control-allow-credentials: true`; `https://evil.example` prints no `allow-origin` line.

### Account e-mail (optional — API project)

Links by e-mail: confirming the address, a forgotten password, a change of address and «لم أكن أنا». They are **off**
until the three variables below are set on the API project (then redeploy). While they are off nothing else is
affected: sign-up, sign-in and changing the password with the current one work, the API logs a warning at boot, and the
site and the app hide what needs e-mail (`GET /v1/auth/config` → `emailEnabled`).

| Name | Value |
| --- | --- |
| `BREVO_API_KEY` | Brevo → Settings → SMTP & API → API keys (not an SMTP key) |
| `EMAIL_FROM` | The sender address verified in Brevo |
| `EMAIL_SITE_URL` | `https://thekra-web.vercel.app` (https origin of the site the links open; never read from a request) |

**خطوات المالك (مرة واحدة):**

1. أنشئ حسابًا مجانيًّا في [brevo.com](https://www.brevo.com) بالبريد الذي سترسل منه، والأفضل بريد مخصّص لذكرى.
2. من Settings ← Senders, domains, IPs ← Senders أضف المرسل باسم «ذكرى» وبريدك، ثم أكّده بالرمز الذي يصلك.
3. من Settings ← SMTP & API ← API keys أنشئ مفتاحًا، وانسخه إلى `BREVO_API_KEY` في مشروع الـ API على Vercel (Production)،
   وأضف معه `EMAIL_FROM` و`EMAIL_SITE_URL`.
4. من Settings ← Security ← Authorized IPs اجعل حظر العناوين المجهولة **معطّلًا** لمفاتيح الـ API. فعناوين Vercel تتغيّر، وBrevo
   يفعّل الحظر وحده بعد 30 يومًا بلا عنوان جديد، فيتوقف البريد فجأة. وإن وصلك منه تنبيه بذلك فأعد تعطيله.
5. أعد نشر الـ API، ثم افتح `https://thekra.vercel.app/v1/auth/config` وتأكّد أن فيه `"emailEnabled":true`.
6. جرّب بحسابك: «نسيت كلمة المرور»، وانظر في البريد المهمل (Spam) أيضًا.

**Why Brevo** (docs read 2026-12-22). There is no domain of our own yet, so the provider must accept one verified address:

| Provider | Without a domain | Free plan |
| --- | --- | --- |
| **Brevo** | Yes. A free address (gmail…) is replaced by `name@<id>.t-sender-sib.com`, which passes DMARC ([help](https://help.brevo.com/hc/en-us/articles/14925263522578)) | 300 a day, no end date ([limits](https://help.brevo.com/hc/en-us/articles/208580669)) |
| Resend | No: without a verified domain it sends only to the account's own address ([docs](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)) | 100 a day |
| Mailjet | One address can be validated ([docs](https://dev.mailjet.com/docs/email-api/senders-domains/sender-validation)); no replacement of a gmail sender was found in its docs, so Gmail may refuse it | 200 a day |

Limits that come with this choice: messages carry a small «Sent with Brevo» mark; Brevo rewrites links to count clicks and
offers no switch for it on this plan, so it could read a link (each works once, and a reset link for one hour); and
messages sent without our own domain may land in Spam. The API divides the 300 daily messages
among the kinds, so strangers signing up cannot use up the reset links and the warnings (`DAILY_SHARES` in
`account-mailer.ts`; raise them with a paid plan). Someone who asks for the resets of many accounts at once can still use up the
day's reset messages; only a larger plan removes that. The API log warns when a group is near its share. **When there is a domain:** authenticate it in Brevo (DKIM + DMARC), change `EMAIL_FROM` and
`EMAIL_SITE_URL`, and redeploy. Another provider is one new class in `backend/src/modules/mail/mail-transport.ts`.

### Web push (optional, temporary — API project)

Browser reminders (docs/plan/2026-10-web-push.md). Push is **off** until all of these are set on the API project
(Production and Preview), then redeploy. This setup exists only because of Vercel Hobby limits; when the API moves to
a long-lived server, follow [MIGRATION_OFF_VERCEL.md](MIGRATION_OFF_VERCEL.md).

| Name | Value |
| --- | --- |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Run `pnpm --filter backend push:keys` once on your computer; paste the two values. Keep them: changing them signs every browser out of reminders. |
| `VAPID_SUBJECT` | `mailto:` + your email |
| `PUSH_PUBLIC_API_URL` | `https://thekra.vercel.app` (the API's production origin, no trailing slash) |
| `QSTASH_TOKEN` | Upstash console → QStash → `QSTASH_TOKEN` (free account) |
| `QSTASH_URL` | Only if the console shows one other than `https://qstash.upstash.io` |
| `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` | Upstash console → QStash → signing keys |
| `CRON_SECRET` | A long random string; Vercel sends it with the daily cron (`backend/vercel.json` → `crons`) |

Check after the redeploy: `curl https://thekra.vercel.app/v1/push/config` shows `"enabled":true`. The cron runs only
on the production deployment, once a day (Hobby).

## Latency: function region and CDN cache

**Region.** `backend/vercel.json` sets `"regions": ["fra1"]` so the API runs in Frankfurt, next to the
Neon database (`aws-eu-central-1`). Vercel's default for new projects is `iad1` (Washington), which put
a transatlantic round trip (~90 ms) in front of every database query. Vercel's docs
([Configuring regions](https://vercel.com/docs/functions/configuring-functions/region), read 2026-10-23)
list Hobby as "Single region", so one region in `vercel.json` is allowed on Hobby; more than one fails the
deployment before the build. If the project dashboard has a region set (Settings → Functions → Function
Regions), keep it equal to `fra1`; if Neon is ever moved, change both together.

**CDN cache.** Public read routes send `Cache-Control: public, s-maxage=…, stale-while-revalidate=…`
(presets in `backend/src/common/http/public-cache.ts`). Vercel's CDN does not cache a request that has an
`Authorization` header, and the API answers `private, no-store` to any request with a bearer token or a
cookie, so a signed-in reader is never served from or written to the shared cache. `Vary: Origin` (CORS) and
`Vary: Authorization` are sent. Vercel strips `s-maxage` and `stale-while-revalidate` from the response it
forwards to the browser, so `curl` against production shows `public` only; use `x-vercel-cache` (HIT / STALE /
MISS) to see the CDN state. No new environment variable is involved.

How long a change takes to show: the preset's `s-maxage` (topic pages and catalogues 300 s, one text and its
explanations 120 s, sources 600 s, text of the day 300 s, search 60 s) plus at most one stale answer inside
`stale-while-revalidate`. A `release-db.sh push` or an admin edit needs no action. To show a change sooner:
redeploy the API (Vercel's cache key includes the deployment, so a new deployment starts empty;
[cache keys](https://vercel.com/docs/caching/cdn-cache/purge)), or shorten the preset in `public-cache.ts`.
Purging by tag needs a `Vercel-Cache-Tag` response header, which this API does not send yet.

## 4. First migration + data

1. Push to `master` (or trigger Deploy). The API build runs:
   `prisma generate` → `prisma migrate deploy` → `pnpm run build` (`nest build`, then
   `scripts/bundle.mjs` writes `dist/bundle/*.mjs`).
2. Copy the content into Neon with the release pipeline. The full guide (what is removed
   and why, and every check) is [docs/build/RELEASE_DB.md](../build/RELEASE_DB.md).
   `scripts/db-push-to-neon.sh` is superseded: it copied the development accounts, and it
   now refuses to run.

```bash
scripts/release-db.sh build                              # local → cleaned thekra_release → /tmp/thekra-release.dump
export NEON_DATABASE_URL='postgresql://…neon-direct…'    # direct host, not -pooler; never printed
scripts/release-db.sh push                               # type PUSH (or --yes); verifies Neon afterwards
DATABASE_URL="$NEON_DATABASE_URL" ADMIN_EMAIL='you@example.com' ADMIN_PASSWORD='<16+ chars>' \
  pnpm --filter backend admin:create                     # again after every push
```

   These are one-off command inputs, not API config: `NEON_DATABASE_URL`, `ADMIN_EMAIL`,
   `ADMIN_PASSWORD`, and the optional `LOCAL_DATABASE_URL`, `PG_BIN` and `PG_CONTAINER`.
   Do not add them to the Vercel project or to CI.

3. Confirm `GET https://<api>/health/ready` returns `database: up`, and that
   `/v1/sources?limit=5` reports `meta.total` 88.

## 5. Custom domain

- Frontend project → Domains → add `thekra.example` (and `www` if desired).
- Point DNS as Vercel instructs.
- Add the final frontend origin(s) to backend `CORS_ORIGINS` as exact entries (e.g.
  `https://thekra.example,https://www.thekra.example`) and redeploy the API.
- Update frontend `NEXT_PUBLIC_API_URL` if the API also gets a custom host.

## 6. Local verify

```bash
pnpm --filter frontend build
pnpm --filter backend build
pnpm --filter backend gate:vercel   # the Vercel gate, see below (needs the local DB from backend/.env)
```

## Why the API is bundled (require(esm))

`@nestjs/common`, `core`, `platform-express`, `config`, `jwt`, `passport`, `schedule`,
`cache-manager`, `axios` and `mapped-types` 12.x are ESM-only (`"type": "module"`).
`@nestjs/throttler` 6.7.1 (its latest release) is still CommonJS and `require()`s
`@nestjs/common`. Node 22.12+ allows `require()` of an ES module by default, so
it works locally. Vercel's function loader (`/opt/rust/nodejs.js`, which wraps
`Module._load`) does not, and every request died with:

```
Error [ERR_REQUIRE_ESM]: require() of ES Module …/@nestjs/common/index.js from
…/@nestjs/throttler/dist/throttler.decorator.js not supported.
```

(Vercel's docs confirm the default: require(esm) is disabled unless the project sets
`NODE_OPTIONS=--experimental-require-module`
— [Advanced Node.js usage](https://vercel.com/docs/functions/runtimes/node-js/advanced-node-configuration).
That env var would also work, but it depends on a platform-side default we do not
control; the bundle does not.)

The build therefore bundles the compiled app (`dist/`, which already carries the
decorator metadata) with esbuild, which links CommonJS and ESM at build time so no
runtime `require()` of an ES module is left:

| Piece | Role |
| --- | --- |
| `backend/scripts/bundle.mjs` | `dist/main.js` → `dist/bundle/main.mjs` (plain server) and `dist/serverless.js` → `dist/bundle/serverless.mjs` (Vercel). Kept external (`scripts/bundle-externals.mjs`): `argon2`, `@prisma/client`, `pino-http` (native binding / generated client / pino's worker-thread files) and the optional, uninstalled Nest transports. Plugin `embed-taxonomy` inlines `prisma/taxonomy/taxonomy.yaml` and `topic-themes.yaml` (topic pairs and themes, read by the sins and good-deeds pages): the function does not ship `prisma/`. Unbundled code (`dist/main`, vitest, import scripts) reads them from disk relative to `src/modules/taxonomy/taxonomy-files.ts`, never `process.cwd()`. |
| `backend/src/serverless.ts` | Default-exports `(req, res)`. Creates the Nest app once per function instance (`configureApp` + `app.init()`, no port), reuses it for every invocation, and clears the cache if boot fails. |
| `backend/api/index.mjs` | The Vercel Function entry; re-exports the bundled handler. |
| `backend/vercel.json` | `framework: null`, rewrite of **every** path to `/api` (so `/health` and `/v1/*` keep their paths), `includeFiles: package.json` (the health endpoint reads its version from it at runtime, which file tracing cannot see), `outputDirectory: public`. |
| `backend/public/.gitkeep` | Vercel refuses a build with no output directory (`STATIC_BUILD_NO_OUT_DIR` / `STATIC_BUILD_EMPTY_OUT_DIR`). The placeholder is the only static file served. |

`pnpm --filter backend start:bundle` runs the bundled server (`node dist/bundle/main.mjs`);
`start:prod` and `start:dev` now run the bundle (`dist/bundle/main.mjs`): plain Node cannot load the `@thekra/practice-core` TypeScript source, and esbuild compiles it in.

### The gate

`--no-experimental-require-module` is the local stand-in for Vercel's loader. Any
change to the API's build or dependencies must pass:

```bash
pnpm --filter backend gate:vercel
# = pnpm run build && node scripts/gate-vercel.mjs
```

It boots the bundle with the flag (once with `backend/.env` as is, once with
`NODE_ENV=production` and throwaway JWT secrets) and once without it, checks
`/health`, `/v1/sins`, `/v1/good-deeds/dhikr/quotes` and a themed
`/v1/sins/tark-as-salah/quotes?theme=…` return 200 with non-empty data (and non-empty
`meta.themes` on the quote pages) plus the helmet headers, and calls `api/index.mjs`
through a plain `http` server on several requests and asserts the Nest app was created
once. It does that last leg twice: from the repo, and from a temporary replica of the
function tree holding only `api/index.mjs`, the serverless bundle, `includeFiles` from
`vercel.json` and the externals linked into `node_modules`, with the cwd at the tree root
(as `/var/task` is). Only that replica catches a runtime read of a file Vercel does not
ship; the repo legs run with every source file in reach. Last, a negative control: un-bundled `dist/main.js`
under the flag must still fail with `ERR_REQUIRE_ESM`. Manual equivalent:

```bash
cd backend && pnpm build && PORT=3098 node --no-experimental-require-module --env-file=.env dist/bundle/main.mjs
```

The gate cannot prove the Vercel runtime itself. What was checked beyond it (2026-10-22,
Vercel CLI 65.1.0): `vercel build` on a copy of the repo produced a 25 MB function with
the bundle, `package.json`, the Prisma engine, `argon2` prebuilds and `pino-http`'s
dependencies; that function tree ran under the flag, including with Vercel's request/response
helpers (`res.status/json/send`, lazy `req.query`/`req.body`) applied. Not checked: a
real deployment, and Prisma's Linux engine (the local machine is macOS; Vercel's build
runs `prisma generate` on Linux, and file tracing includes whichever engine it generates).

## Fallback — Render free for the API

If the Function route fails (native `argon2`, bundle size, long-lived `@nestjs/schedule`
jobs), create a Render **Web Service** (Node 24: require(esm) works, so `node dist/main` or
`dist/bundle/main.mjs` both run):

- Root directory: `backend`
- Build: `pnpm install && pnpm exec prisma generate && pnpm exec prisma migrate deploy && pnpm run build`
- Start: `pnpm run start:prod`
- Same env vars as §3 (use Neon pooled + direct URLs).

Keep the Next.js app on Vercel; set `NEXT_PUBLIC_API_URL` to the Render URL and
`CORS_ORIGINS` on Render to the Vercel frontend URL.

## Hobby / non-commercial note

Vercel Hobby and Neon free tiers are for personal, non-commercial projects. Do not
rely on them for paid traffic or SLA-backed production without upgrading.
