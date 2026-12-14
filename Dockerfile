# syntax=docker/dockerfile:1
# One Dockerfile, one target per app (backend, cms, landing); the compose file picks the target.

# ============================================================
# Base — Node 22 + pnpm (openssl: the Prisma engine needs it on alpine)
# pnpm via npm -g, not corepack: the binary lives in /usr/local and runs as any
# user without a runtime download (corepack keeps pnpm in the HOME of whoever
# built the image, and the runtimes run as `node`).
# ============================================================
FROM node:22-alpine AS base
RUN apk add --no-cache openssl \
  && npm install -g pnpm@9.0.0 \
  && npm cache clean --force
ENV NEXT_TELEMETRY_DISABLED=1 TURBO_TELEMETRY_DISABLED=1
WORKDIR /app

# ============================================================
# Dependencies — only manifests + packages/, so this layer is invalidated
# only when dependencies change. EVERY apps/*/package.json goes here,
# otherwise `pnpm install --frozen-lockfile` fails.
# ============================================================
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/ ./packages/
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/cms/package.json ./apps/cms/package.json
COPY apps/landing/package.json ./apps/landing/package.json
RUN pnpm install --frozen-lockfile

# ============================================================
# Source — full monorepo source on top of deps
# ============================================================
FROM deps AS source
COPY . .

# ============================================================
# Compiled packages (consumed through dist/): Prisma client + tsc
# ============================================================
FROM source AS packages-build
RUN pnpm --filter @repo/database build
RUN pnpm --filter @repo/slides build

# ============================================================
# Backend (NestJS — port 4050)
# Migrations and seed do NOT run on boot. The deploy runs them in a one-off
# container before recreating the services:
#   docker compose run --rm backend sh -c "pnpm --filter @repo/database db:migrate:deploy && pnpm --filter @repo/database db:seed"
# If that fails, the old version stays up.
# ============================================================
FROM packages-build AS backend-build
RUN pnpm --filter backend build

FROM base AS backend
ENV NODE_ENV=production PORT=4050
COPY --from=backend-build /app/node_modules ./node_modules
COPY --from=backend-build /app/packages ./packages
COPY --from=backend-build /app/apps/backend/node_modules ./apps/backend/node_modules
COPY --from=backend-build /app/apps/backend/dist ./apps/backend/dist
COPY apps/backend/package.json ./apps/backend/package.json
COPY package.json pnpm-workspace.yaml ./
# The uploads volume folder already owned by `node`: a new named volume inherits it. An existing
# volume keeps its owner, so the deploy chowns it once before starting the new image.
RUN mkdir -p /app/apps/backend/uploads && chown node:node /app/apps/backend/uploads
USER node
EXPOSE 4050
CMD ["node", "apps/backend/dist/main.js"]

# ============================================================
# Next apps — common build
# NEXT_PUBLIC_* are baked into the bundle by `next build`: they come in as ARGs
# without a default and the build fails if they are empty (otherwise the image
# points nowhere and it only shows in the browser).
# NODE_ENV=production explicitly: inheriting `development` breaks prerendering.
# ============================================================
FROM packages-build AS next-build-base
ENV NODE_ENV=production
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_GRAPHQL_PATH
# Version shown by the apps: the deploy passes the commit SHA and the build time.
ARG GIT_SHA=dev
ARG BUILD_TIME=
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_GRAPHQL_PATH=$NEXT_PUBLIC_GRAPHQL_PATH \
    NEXT_PUBLIC_APP_VERSION=$GIT_SHA \
    NEXT_PUBLIC_BUILD_TIME=$BUILD_TIME
RUN test -n "$NEXT_PUBLIC_API_URL" || (echo "build arg NEXT_PUBLIC_API_URL is required" >&2 && exit 1)
RUN test -n "$NEXT_PUBLIC_GRAPHQL_PATH" || (echo "build arg NEXT_PUBLIC_GRAPHQL_PATH is required" >&2 && exit 1)

# ---- CMS (4051)
FROM next-build-base AS cms-build
RUN pnpm --filter cms build

# Standalone runtime (next.config: output "standalone" + outputFileTracingRoot at the repo root).
# The standalone output carries neither public/ nor .next/static: both are copied by hand.
FROM node:22-alpine AS cms
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=4051
WORKDIR /app
COPY --from=cms-build --chown=node:node /app/apps/cms/.next/standalone ./
COPY --from=cms-build --chown=node:node /app/apps/cms/.next/static ./apps/cms/.next/static
COPY --from=cms-build --chown=node:node /app/apps/cms/public ./apps/cms/public
USER node
EXPOSE 4051
CMD ["node", "apps/cms/server.js"]

# ---- Landing (4052)
FROM next-build-base AS landing-build
RUN pnpm --filter landing build

FROM node:22-alpine AS landing
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=4052
WORKDIR /app
COPY --from=landing-build --chown=node:node /app/apps/landing/.next/standalone ./
COPY --from=landing-build --chown=node:node /app/apps/landing/.next/static ./apps/landing/.next/static
COPY --from=landing-build --chown=node:node /app/apps/landing/public ./apps/landing/public
USER node
EXPOSE 4052
CMD ["node", "apps/landing/server.js"]
