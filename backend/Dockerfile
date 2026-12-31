# Production image of the Nest API. Build from the repository root (the pnpm workspace):
#   docker build -f backend/Dockerfile .
# Kamal builds it with config/deploy.api.yml. The image runs `prisma migrate deploy` before the API starts
# (docker-entrypoint), so a deploy applies the migrations it ships, as the Vercel build did.

FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@11.7.0 --activate
WORKDIR /app

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --filter "backend..."
RUN pnpm --filter backend exec prisma generate && pnpm --filter backend run build

FROM base AS runner
ENV NODE_ENV=production PORT=3001
# The workspace's installed packages (the bundle keeps argon2 and the Prisma client external; the Prisma CLI runs
# the migrations) and the backend's build, schema and migrations.
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/packages ./packages
COPY --from=build --chown=node:node /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=build --chown=node:node /app/backend/node_modules ./backend/node_modules
COPY --from=build --chown=node:node /app/backend/dist ./backend/dist
COPY --from=build --chown=node:node /app/backend/prisma ./backend/prisma
COPY --from=build --chown=node:node /app/backend/package.json /app/backend/prisma.config.ts ./backend/
COPY --chown=node:node backend/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
WORKDIR /app/backend
USER node
EXPOSE 3001
ENTRYPOINT ["docker-entrypoint.sh"]
# The bundle, not dist/main.js: plain Node cannot load @thekra/practice-core (TypeScript source).
CMD ["node", "--enable-source-maps", "dist/bundle/main.mjs"]
