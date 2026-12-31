#!/bin/sh
# Applies the migrations this image ships, then starts the API. Set SKIP_MIGRATIONS=1 to start without them
# (for example a one-off `kamal app exec` while another container is migrating).
set -e
if [ "$SKIP_MIGRATIONS" != "1" ]; then
  # The pinned CLI of backend/package.json (never a bare npx prisma).
  ./node_modules/.bin/prisma migrate deploy
fi
exec "$@"
