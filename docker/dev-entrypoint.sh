#!/bin/sh
# Boot of the dev backend container (docker-compose.dev.yml).
#
#   1. pnpm install       — no-op when the image is current; picks up a new lockfile without a rebuild.
#   2. build packages     — the dist/ of @repo/* must exist before the backend and the seed.
#   3. migrate deploy     — brings the compose Postgres to the latest migration, no prompt.
#   4. seed               — idempotent; runs on every boot.
#   5. dev                — `pnpm --filter backend dev`.
#
# Any argument replaces step 5, with the database already migrated:
#   docker compose -f docker-compose.dev.yml run --rm backend pnpm --filter backend test
set -eu
cd /app

log() { printf '\n> %s\n' "$*"; }

log "pnpm install"
pnpm install --frozen-lockfile --prefer-offline

# @repo/database's build runs prisma generate (client for the container's platform).
log "build packages"
pnpm turbo run build --filter='./packages/*'

log "migrate deploy"
pnpm --filter @repo/database db:migrate:deploy

log "seed"
pnpm --filter @repo/database db:seed

if [ "$#" -gt 0 ]; then
  log "$*"
  exec "$@"
fi

log "dev"
exec pnpm --filter backend dev
