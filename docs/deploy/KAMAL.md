# Self-hosting with Docker and Kamal

The API, the site and Postgres run on one server with [Kamal 2](https://kamal-deploy.org). The configs name no
server, domain or secret, so moving from the temporary Hetzner server to iEasyBooks only changes the shell variables
and `.kamal/secrets`. Read [MIGRATION_OFF_VERCEL.md](./MIGRATION_OFF_VERCEL.md) first.

| File | What it runs |
| --- | --- |
| `backend/Dockerfile` | the Nest bundle (`dist/bundle/main.mjs`); `prisma migrate deploy` runs before each start (`backend/docker-entrypoint.sh`) |
| `frontend/Dockerfile` | the Next.js standalone server (`output: 'standalone'` in `frontend/next.config.ts`) |
| `config/deploy.api.yml` | the API, kamal-proxy (Let's Encrypt) and the `db` accessory (Postgres 18 like Neon, port bound to 127.0.0.1) |
| `config/deploy.web.yml` | the site, on the same proxy |

## Variables

Shell (not secret), read by the configs' ERB:

- `THEKRA_SERVER_IP` (required).
- `THEKRA_API_HOST`, `THEKRA_WEB_HOST`: default to `api.thekra.<ip>.sslip.io` and `thekra.<ip>.sslip.io` until a
  domain exists. Both names must resolve to the server for Let's Encrypt.

`.kamal/secrets` (git ignores it; dotenv format) holds every name under `env.secret` in both configs plus
`POSTGRES_PASSWORD`. `DATABASE_URL` and `DIRECT_URL` are both
`postgresql://thekra:<POSTGRES_PASSWORD>@thekra-api-db:5432/thekra` (the accessory's name on Kamal's network). Copy
the JWT values from the old deploy when they can be read: new JWT secrets sign everyone out once. `AUTH_PROXY_SECRET` is one
random value shared by both configs: the site's sign-in handlers send it with the visitor's address, and the site's
proxy keeps `forward_headers: false` so that address is the one kamal-proxy wrote, not one the visitor sent. The
account e-mail variables (`BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_SITE_URL`) are not set yet, so links by e-mail stay
off. Set by the config
itself: `PORT`, `TRUST_PROXY=1` (kamal-proxy is the one hop), `ATHAR_PUBLIC_ENABLED=true` and `CORS_ORIGINS` (the
site's host).

## Commands

The server is ARM64 (`builder.arch: arm64`, Hetzner CAX), so an Apple-silicon Mac builds natively. Images go to a
registry Kamal runs on the server through an SSH tunnel (`registry.server: localhost:5555`).

```bash
kamal setup  -c config/deploy.api.yml   # first time: Docker, proxy, Postgres, API
kamal deploy -c config/deploy.web.yml   # site (setup is not needed: the proxy is shared)
kamal deploy -c config/deploy.api.yml   # later API releases
kamal app logs -c config/deploy.api.yml
```

Kamal builds from a clean clone of the current commit, so commit before deploying. Deploy the API (with its data)
before the site: `next build` prerenders pages from `NEXT_PUBLIC_API_URL`, and a build against an empty or unreachable
API ships empty pages until their next revalidation.

## Moving the data

Restore a `pg_dump -Fc` of the old database through a tunnel to the accessory before the first API start, or with
the API stopped; then compare the row count of every table with the source (`BetaNote` keeps its screenshots as
`bytea`, so they travel with the dump).

```bash
ssh -N -L 15432:127.0.0.1:5432 root@$THEKRA_SERVER_IP &
pg_restore --no-owner --no-acl -d "postgresql://thekra:<password>@127.0.0.1:15432/thekra" backup.dump
```

## Web push

Off, as it was on Vercel production (none of its variables were set there). To turn it on, add `VAPID_*`, `QSTASH_*`
and `CRON_SECRET` under `env.secret`, and `PUSH_PUBLIC_API_URL: https://<api host>` under `env.clear`. The daily
top-up that the Vercel cron ran is now an in-process job (`PushService.refillDaily`, 01:17 UTC); replacing QStash
itself is §1 of MIGRATION_OFF_VERCEL.md.
