# CLAUDE.md

Instructions for Claude Code when working in this repository. Lessons live in `docs/lessons/`,
decisions in `docs/decisions/`.

## Before anything

- Before debugging an error, search `docs/lessons/` (`grep -ril "<part of the error>" docs/lessons`).
  After fixing an error that was not obvious, add a lesson, one file per lesson, format in
  `docs/lessons/README.md` (Sintoma / Causa / Correção / Como evitar / Evidência).
- A technical or product decision made along the way goes to `docs/decisions/<CARD>-<slug>.md`
  (format in `docs/decisions/README.md`), one file per card, no global numbering.

## Process

- Go from spec → plan → stories → PR on your own. Stop only for a **new product decision** (something
  the spec does not cover that changes what users see or pay) or a **real blocker** (a credential only
  the owner has, an irreversible action outside what was agreed). Technical doubt: pick the simplest path
  that fits the repo, record it in `docs/decisions/` and go on.
- A broken deploy is your job: read the logs, find the cause, fix it, record the lesson and check that
  production is back. Do not report "the deploy failed" and stop.
- Use what the machine already has (`gh` authenticated, installed CLIs) before asking for something.
- Merging: the owner confirms every merge to `main` (it deploys to production). Open the PR green, say
  what it changes and what you will check after the deploy, and wait.

## Git and GitHub

- **Write commit messages and pull request titles/bodies in English**, always — even
  when the conversation is in Portuguese.

## Repository layout

pnpm workspaces + Turborepo. Apps live in `apps/`, shared code in `packages/`.

| Path | What | Port |
|---|---|---|
| `apps/backend` | NestJS, GraphQL code-first, Prisma | 4050 |
| `apps/cms` | Next.js admin panel | 4051 |
| `apps/landing` | Next.js public site | 4052 |
| `packages/database` | `@repo/database`: Prisma schema, migrations, client (compiled to `dist/`) | |
| `packages/graphql` | `@repo/graphql`: Apollo client, queries, types (consumed as source) | |
| `packages/types` | `@repo/types` (source) | |
| `packages/ui` | `@repo/ui`: Tailwind components (source) | |
| `packages/tsconfig` | `base.json`, `nextjs.json`, `nestjs.json` | |
| `packages/eslint-config` | `base.js` | |

## Workspace conventions

- **Naming**: packages are `@repo/<name>`, apps have plain names (`backend`, `cms`,
  `landing`). Internal dependencies are always `"@repo/x": "workspace:*"` so pnpm links
  the folder and Turborepo orders builds correctly.
- **Run scripts per package with `pnpm --filter <name> <script>`** from the repo root.
  Do not `cd apps/x && pnpm ...` in scripts, Dockerfiles or CI.
- **tsconfig**: apps extend `@repo/tsconfig/nextjs.json` or `nestjs.json`; packages
  extend `base.json`. An app's own `tsconfig.json` only declares `paths` and `include`.
- **Source packages** (`ui`, `graphql`, `types`) export `./src/index.ts` and are listed
  in each Next app's `transpilePackages`. No build step; hot reload crosses packages.
- **`@repo/database` is compiled** (`build` = `prisma generate && tsc`, `main` points to
  `dist/`). NestJS consumes plain CommonJS and the Prisma client must be generated before
  anything imports it, hence `build.dependsOn: ["^build"]` in `turbo.json`.
- **Ports are fixed per app** (4050/4051/4052) in `package.json`, `PORT` and both compose
  files. A new app takes the next port in the range.

## Database (Prisma)

- **Never `prisma db push`.** The `db:push` script is disabled on purpose: it bypasses
  migration history and desyncs production. Every schema change becomes a migration:

  ```bash
  docker compose -f docker-compose.dev.yml exec backend \
    pnpm --filter @repo/database db:migrate:dev --name <descriptive_name>
  ```

  Without a database (no Docker in the session):
  `pnpm --filter @repo/database db:migrate:new --name <descriptive_name>`.
- **A migration only comes out of Prisma, never with a name or time typed by hand.** Never edit or
  rename a migration that is already on `main`. If `main` gained a migration after yours, delete
  **your** folder and generate it again. `pnpm --filter @repo/database db:migrate:lint` checks names,
  order and edits against `origin/main` before you push.
- Migrations are additive (expand/contract): a new column is optional or has a default; removing or
  renaming is a second PR once no code uses the old one.
- Production does **not** migrate on boot: the deploy runs `db:migrate:deploy` and `db:seed` in a
  one-off backend container before recreating the services, then `db:migrate:check` after.
- Prisma commands run from `packages/database`, which does not read the root `.env`.
  Run them inside the dev container (above) or export `DATABASE_URL` first.
- Postgres runs in UTC. The dev port comes from `POSTGRES_DEV_PORT` (default 5433): each worktree
  uses its own port in its `.env`, so its tests never hit another copy's database.

## Build and tests

- Before opening a PR: `pnpm turbo run typecheck lint test build` green. Vitest (SWC) does not
  check types, so tests passing says nothing about `tsc`.
- `@repo/database` and `@repo/slides` are consumed through `dist/`: after changing them, or after a
  merge that touches them, build them before testing or typechecking consumers. Changed a shared
  package: typecheck **all** its consumers (`pnpm turbo run typecheck --filter=...<package>`).
- Backend tests need Postgres: export `DATABASE_URL` pointing at this worktree's dev database
  (`localhost:$POSTGRES_DEV_PORT`); `turbo run test` passes it through. The suite uses one database,
  `ei_test`, on that server: never run two backend test runs against it at once (host and dev
  container included). After a run was disturbed, `drop database ei_test` and run again.
- A dependency imported at runtime goes in the `dependencies` of the package that imports it; only
  `@types/x` passes the typecheck and breaks the image (strict pnpm).
- Format with the repo config only (`.prettierrc.json`, `pnpm format` on the files you touched). If
  formatting blows up the diff, restore the file and reapply only your edit.

## Parallel work (several agents)

- A story branches from the current `main` and comes back in a small PR. No epic branches: if you need
  another story's code, wait until it is on `main` and rebase; never copy it.
- Write in files of your own domain, not in central ones: a decision in
  `docs/decisions/<CARD>-<slug>.md`, a lesson in `docs/lessons/YYYY-MM-DD-<slug>.md`, a backend domain
  registers its own providers in its module.
- `pnpm-lock.yaml` conflict: take `main`'s and run `pnpm install` again; never edit the lockfile by hand.

## Local development

- **Check the Docker daemon before any `docker` or `docker compose` command** —
  `docker info > /dev/null 2>&1`. If it is down, say so and stop; do not improvise a
  host-only setup around it.
- **Bring the dev environment up with the dev compose file**, as documented under
  "Rodando com Docker (Dev com Hot-Reload)" in the README:

  ```bash
  docker compose -f docker-compose.dev.yml up --build
  docker compose -f docker-compose.dev.yml up db backend      # API only
  ```

  It carries the Postgres credentials, the `NEXT_PUBLIC_*` variables and the port
  mappings the apps need, and mounts the source folders as volumes for hot reload. The
  backend boots through `docker/dev-entrypoint.sh` (install → build packages → migrate →
  seed → dev); a command after the service replaces only the last step:
  `docker compose -f docker-compose.dev.yml run --rm backend pnpm --filter backend test`.
- A new environment variable goes into `.env.example`, commented, in its app's block, in the
  same PR. If production requires it, also into `docker-compose.yml` with `${VAR:?VAR is required}`.
- Plain `docker compose up` is the **production** stack — it does not expose Postgres to
  the host and refuses to start without `POSTGRES_*`, `JWT_SECRET` and `NEXT_PUBLIC_*`
  in `.env`. Do not reach for it to run things locally.
- Running the apps on the host with `pnpm dev` is the harder path: it needs
  `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_GRAPHQL_PATH` exported and the Prisma caveat
  above. The dev compose file avoids all of it.
- Adding a dependency: run `pnpm --filter <name> add <pkg>` inside the dev container so
  `pnpm-lock.yaml` is updated with the same pnpm version the images use.

## Docker

- **One `Dockerfile`, one target per app** (`backend`, `cms`, `landing`). Stages `base`,
  `deps`, `source` and `database-build` are shared; the compose file picks the target.
- The `deps` stage copies only `pnpm-lock.yaml`, `pnpm-workspace.yaml`, the root
  `package.json`, `packages/` and each app's `package.json`. **Every new app needs its
  `COPY apps/<app>/package.json` line there** (and in `Dockerfile.dev`), otherwise
  `pnpm install --frozen-lockfile` fails.
- `NEXT_PUBLIC_*` values are baked into the Next bundle at build time. They enter as
  `ARG`s in the build stages and as `build.args` in `docker-compose.yml`. Changing them
  in production requires a rebuild, not a restart.
- `openssl` is installed in the alpine base because the Prisma engine needs it.
- Runtime images run as `node` (no root). The Next apps run their `output: "standalone"`
  server (`node apps/<app>/server.js`); `public/` and `.next/static` are copied by hand.
  Anything the backend writes at runtime must go to a volume (only uploads today).
- `NEXT_PUBLIC_*` build args have no default: an empty one fails the build.
- Dev images (`Dockerfile.dev`) mount **only source folders** (`apps/<app>/app`,
  `components`, `packages/*/src`) as volumes. Never mount the repo root over `/app`: it
  would hide the `node_modules` and `dist` built into the image.
- Uploads live in the named volume `uploads`; `UPLOADS_DIR` must match the mount path or
  files land in the container's writable layer and vanish on redeploy.

## Adding an app or package

Package: `package.json` named `@repo/<name>` with `workspace:*` deps, `tsconfig.json`
extending the shared one, add to consumers' `transpilePackages` if it is a source
package, `pnpm install` in the dev container, add its `src` to the dev volumes if it
should hot reload.

App: pick the next port, `package.json` + `tsconfig.json` + `next.config.js` with
`transpilePackages`, `COPY` line in `Dockerfile` (`deps` stage) and `Dockerfile.dev`,
`<app>-build` and `<app>` stages, a service in **both** compose files, and a
`CORS_ORIGINS` entry on the backend if it calls the API. If it is public, add it to the
proxy network and an nginx conf.

## Deploy

Push to `main` triggers `.github/workflows/deploy.yml` on the self-hosted runner. It
writes `/opt/engenhariainversa/.env` from repository secrets (`chmod 600`), builds the
images, hands the uploads volume to the `node` user, migrates and seeds in a one-off
container, runs `up -d --remove-orphans`, waits for the backend health check
(`GET /health`), runs the migration drift check and prunes images.

Required secrets: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`
(host `db`), `JWT_SECRET`, `STAFF_JWT_SECRET`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_GRAPHQL_PATH`. Keep the
list in `.env.example` in sync when adding one.

Live presentations use GraphQL subscriptions over a websocket on the backend's
`/graphql`. The nginx and Cloudflare requirements of the production server are in
`docs/infra/websockets.md`; live state is in memory, so the backend runs as a single
instance.

## Landing SEO

- A new public page goes into `PAGES` (`apps/landing/lib/seo.ts`): sitemap and `llms.txt` come from it.
- The home reads the CMS content on the server through `withLastGood` (`lib/last-good.ts`): an API outage never
  becomes a 500 or an empty first HTML. Do not move home content back to client-side `useQuery`.
- No external font or script hosts: fonts are self-hosted (`public/fonts`, `@fontsource`).
- Pages that must stay out of the index use `robots: { index: false }` metadata, not a robots.txt `disallow`.

## Backend conventions

- Environment variables are read only through `apps/backend/src/config/env.ts` (zod, validated at
  boot; the error names the variable, never its value). A new variable goes into the schema,
  `.env.example` and, if production needs it, `docker-compose.yml`.
- Errors: every `extensions.code` the API sends is in `src/common/error-codes.ts` (a test scans the
  source). `formatGraphQLError` masks anything else as `UNKNOWN` with the request id
  (`X-Request-Id`) and logs the real error. An expected error is an `HttpException` or a
  `GraphQLError` with a catalog code, never a bare `throw new Error`.
- Staff (CMS) sessions: every JWT is signed and verified through `RealmTokens` (`src/auth/realm.ts`)
  with `STAFF_JWT_SECRET`, audience `staff` and a `kind`. The `JwtModule` has no default secret on
  purpose; never call `jwt.sign`/`jwt.verify` directly. The session strategy reads the member again
  on every request, so a deactivated member (`users.is_active = false`) is refused at once, and so
  are their API keys and presenter links.
- Every mutation checks a permission of the CMS role matrix (`@UseGuards(..., RolesGuard)` +
  `@Resource`); `src/security/mutation-guards.test.ts` fails on a new one without it. This is the
  project's `@StaffCan` (the matrix stays editable in the CMS; see `docs/decisions/EI-68-staff-realm.md`).
- Admin rules live in `UsersService`: nobody changes their own role, deactivates or deletes
  themselves, and the last active admin cannot be demoted, deactivated or deleted (checked in a
  serializable transaction).
- CMS session: tokens live only in the HttpOnly cookies `ei_staff_access`/`ei_staff_refresh`, set by the CMS
  server (`apps/cms/app/api/session/*`). The browser calls the API through the same-origin proxies
  `/api/graphql` and `/api/uploads` (`apps/cms/lib/session.ts`: single-flight rotation, `Sec-Fetch-Site`
  check); the live socket opens with a 60 s `realtimeTicket`. Never hand a token to page JS, never call the
  API's `login`/`staffRefreshSession` from the browser, and never redirect from a Next middleware behind the
  proxy (docs/lessons/2026-12-18-next-middleware-redirect-host.md).
