# Video Library — Implementation Plan

> **For agentic workers:** this is a phase-level plan. Before starting a phase, expand it
> into a task-by-task TDD plan in the style of
> `2026-10-01-ei-3b-presentations-live.md` (checkbox steps, exact code), against the
> repository **as it is then** — steps (1) rebrand and (2) skill alignment land first and
> change the baseline this plan relies on.

**Goal:** host lesson videos on Bunny Stream behind a provider abstraction, play them on
web and mobile with a dynamic watermark, and offer revocable offline downloads on mobile.

**Spec:** `docs/superpowers/specs/2026-12-11-video-library-design.md`

**Status:** awaiting Pedro's approval of the spec, including the pending decisions P1–P5
(§3.1). Nothing is implemented.

## Global constraints

- Everything in `CLAUDE.md`: `pnpm --filter`, Docker daemon check, dev compose, migrations
  only via `db:migrate:dev --name …` inside the dev container, never `db push`, fixed
  ports, English commits/PRs, `COPY apps/<app>/package.json` in both Dockerfiles for new
  apps, new deploy secrets in `.env.example` + `CLAUDE.md` + workflow.
- deploy-kit conventions: zod `env.ts`, `ERROR_CODES` + `AppError`, `@Can()` and the
  permissions matrix, throttler buckets, `InboundEvent` + `PgQueueWorker`, `AuditLog`
  with `sanitizeMetadata`, e2e on the test database, `fakeFetch` for adapters, one Nest
  module and one Prisma file per domain, `@repo/graphql/<domain>` subpaths, brand tokens
  only.
- **No Bunny identifiers outside `apps/backend/src/video/providers/bunny/`**, env/config
  and docs. A CI grep enforces it from Phase 1 on.
- **No signed URL in logs.** The logger-spy test from Phase 3 stays green in every later
  phase.
- One phase = one PR from `main` to `main`. Phases touching the schema or adding
  dependencies run sequentially.
- Re-check the Bunny docs (token, TUS, webhook) at the start of Phase 2; the spec's
  details were verified on 2026-12-11.

## Phases

| Phase | Delivers | Depends on |
|---|---|---|
| 0 | Prerequisites: baseline gaps + access model (P1) | steps (1) and (2) merged |
| 1 | Provider interface, `Video` model, fake provider, registry | 0 |
| 2 | Bunny adapter, library setup script, webhook pipeline, CMS upload | 1 |
| 3 | Playback, download, revalidation, progress and event endpoints | 2 |
| 4 | Student web app and web player with watermark | 3 |
| 5 | Mobile app and mobile player with watermark | 3 |
| 6 | Mobile offline downloads | 5 |

---

### Phase 0 — Prerequisites

**0.1 Baseline gap check.** List which spec §2 pieces step (2) delivered; add the
missing ones, minimal and tested (`env.ts`, `ERROR_CODES`/`AppError`, `@Can`,
throttler, `InboundEvent` + `PgQueueWorker` + `drain()`, `AuditLog`, test DB).
Record what was added in `docs/decisions/<card>-video-library.md`.

**0.2 Access model** (if P1 = minimal model).
- Files: `packages/database/prisma/models/courses.prisma` (`Course`, `Lesson`,
  `CourseAccess`, enums), migration `add_courses_and_access` with the partial unique
  index; `apps/backend/src/courses/` (module, service, resolver, types),
  `apps/backend/src/access/access.service.ts` (`canWatch`, `canDownload`,
  `revokeAccess`); seed: role `student`; permissions `course.manage`,
  `course.access.manage`, `video.manage`, `video.preview`.
- Tests: access matrix (spec §12 "Access"), refund cascade in one transaction, partial
  unique index rejects a second active purchase, permissions matrix.
- CMS: `/dashboard/courses` list + editor (lessons ordered like episodes, no video slot
  yet), course access screen (grant purchase, grant share, refund/revoke with impact
  count).

### Phase 1 — Provider interface and data model

- Files: `packages/database/prisma/models/video.prisma` (`Video`, enums,
  `Lesson.videoId`), migration `add_videos`; `apps/backend/src/video/video-provider.ts`,
  `video-provider.registry.ts`, `video-provider.errors.ts`, `video-policy.ts`,
  `videos.service.ts`, `video.module.ts`; `providers/fake/fake.provider.ts`;
  `ERROR_CODES` additions; env additions (`VIDEO_*`, `VIDEO_PROVIDER_FAKE`).
- `VideoPolicy` reads the V10 settings with defaults (e-mail, 15 days, shared no, 2
  devices, TTLs).
- CI grep for Bunny identifiers.
- Tests: registry resolves by record; unknown provider fails at boot; unsupported
  operation → `VIDEO_OPERATION_UNSUPPORTED`; forward-only status transitions; `LIVE`
  rejected on create; policy defaults and overrides; DI smoke and schema snapshot.

### Phase 2 — Bunny adapter, setup, webhook, CMS upload

- **2.1 Docs re-check** (token, TUS, webhook, library/pull zone fields); update spec §4.3
  if anything moved.
- **2.2 Adapter** `providers/bunny/` (`bunny.provider.ts`, `bunny-token.ts`,
  `bunny-tus.ts`, `bunny-webhook.ts`, `bunny-status.ts`, `bunny.config.ts`,
  `fixtures/`). Tests: signer test vector from the official repo, TUS signature, webhook
  signature (valid/tampered/wrong key/missing), status mapping, `HEAD` size read,
  4xx/5xx/429 mapping, every call through `fakeFetch`.
- **2.3 Setup script** `scripts/video/bunny-setup.ts` (idempotent; account key only in
  the command's environment; prints the secrets; verifies unsigned 403 / signed 200 /
  segment 200 / expired 403) and `docs/infra/video-bunny.md` (dashboard checklist, MP4
  fallback before first upload, webhook URL, nginx/Cloudflare notes for
  `/webhooks/video/*`).
- **2.4 Webhook pipeline**: `video-webhook.controller.ts` (`POST /webhooks/video/:provider`,
  raw body, `@SkipThrottle({ ipStrict: true })`), `video-sync.worker.ts`, reconciliation
  job, `videoStatusChanged` subscription. Tests: spec §12 "Webhook pipeline".
- **2.5 CMS upload**: `createVideoUpload`, `attachVideoToLesson`, `deleteVideo`,
  `refreshVideoStatus`; `apps/cms` lesson video slot with `tus-js-client` (new
  dependency), progress, resume after reload, live status badge.
- **2.6 Secrets and deploy**: `BUNNY_STREAM_*` in `.env.example`, both compose files,
  `deploy.yml`, `CLAUDE.md` secrets list.
- Done when: a real upload in the dev library reaches `READY` through the webhook (via a
  tunnel) and `downloadAvailable` is true.

### Phase 3 — Client endpoints

- Files: `apps/backend/src/playback/` (resolver, `playback.service.ts`,
  `downloads.service.ts`, `progress.service.ts`, `playback-event.sink.ts` +
  `postgres-playback-event.sink.ts`); `packages/database/prisma/models/playback.prisma`
  (`DownloadDevice`, `OfflineDownload`, `LessonProgress`, `PlaybackEvent`), migration
  `add_downloads_progress_events`; `@repo/graphql/video` documents and types;
  `sanitizeMetadata` extension.
- Mutations: `requestLessonPlayback`, `requestLessonDownload`, `revalidateDownloads`,
  `releaseDownload`, `saveLessonProgress`, `recordPlaybackEvents`.
- Refund cascade (Phase 0) now also revokes `OfflineDownload` rows.
- Tests: spec §12 "Access", "Downloads", "Provider swap" (full flow on the fake),
  "No URL in logs", rate limits, permissions matrix.

### Phase 4 — Web player

- **4.1 Student web app** (if P2 = `apps/web`): port 4053, `package.json`,
  `tsconfig.json`, `next.config.js` (`transpilePackages`), app shell from `@repo/ui/shell`
  with `PageBar` test, login for `student`, `COPY` lines and stages in both Dockerfiles,
  service in both compose files, `CORS_ORIGINS`, nginx conf + proxy network, deploy.
- **4.2 Player** in `@repo/ui/video/`: `lesson-player.tsx` (hls.js — new dependency —
  with native HLS fallback, own controls, PiP/remote playback off, container
  fullscreen + iPhone pseudo-fullscreen, URL refresh on expiry), `watermark.tsx`,
  `use-playback-telemetry.ts` (progress + batched events).
- **4.3 Pages**: course list, course page with lessons and progress, lesson page.
  CMS preview reuses the player.
- Tests: spec §12 "Web"; Playwright smoke on the lesson page with the fake provider
  serving a local HLS fixture.

### Phase 5 — Mobile app and player

- **5.1 Create `apps/mobile`** (if P3 = yes) with `deploy-kit:react-native-mobile-app`:
  Expo SDK 57, expo-router, dev build, NativeWind with brand tokens, MVVM, zustand,
  MMKV, vault, Apollo via `@repo/graphql` per the skill's GraphQL reference, login for
  `student`, `X-App-Version`, Jest projects, `COPY` line in the `deps` stage and
  `--filter "!mobile"` in the server images.
- **5.2 Spike** (time-boxed, result in `docs/decisions/`): react-native-video version on
  SDK 57 + new architecture (HLS, local file playback, PiP/AirPlay off);
  `expo-screen-capture` FLAG_SECURE and iOS capture-state support, or local Expo module
  `modules/capture-guard`.
- **5.3 Feature `lesson-player`**: model (playback API calls), viewmodel (state, URL
  refresh, capture-guard pause, telemetry through the sync queue), view (player, own
  controls, in-app fullscreen with `expo-screen-orientation`, `Watermark`).
- **5.4** Course list, course and lesson screens; `.web.tsx` player for the `m.` build.
- Tests: `logic` project for the viewmodel and telemetry; `ui` project for watermark
  movement and fullscreen layout; manual device checklist in `apps/mobile/README.md`.

### Phase 6 — Offline downloads

- **6.1 Spike**: background downloader on SDK 57 (iOS background `URLSession`, Android
  resume, pause/resume, progress events); backup exclusion (iOS
  `isExcludedFromBackup` in `modules/capture-guard` or a sibling module, Android config
  plugin for `dataExtractionRules`).
- **6.2 `LocalMediaStore`** interface + plaintext implementation + fake for tests.
- **6.3 Feature `downloads`**: registry store (MMKV), queue (one active, pause, resume,
  URL refresh with the same `downloadId`), revalidation on `appForeground` and after
  login, offline gate with clock-rollback check, `sessionEnded` wipe, device-limit error
  UX, shared-user rule.
- **6.4 Downloads screen**: grouped list, sizes, total used, free space, remove one / all.
- **6.5 Offline playback**: player resolves the source through
  `LocalMediaStore.playableSource`, same `Watermark` with the stored text,
  `MOBILE_OFFLINE` telemetry queued until online.
- Tests: spec §12 "Mobile"; manual checklist (background continuation, airplane mode
  playback, expiry block, logout wipe, absent from backup).

---

## Libraries to add

| Library | Where | Why |
|---|---|---|
| `tus-js-client` | `apps/cms` | Resumable direct upload to the provider (V4) |
| `hls.js` | `@repo/ui` | HLS on browsers without native support |
| `react-native-video` | `apps/mobile` | Own player, HLS + local files, PiP/AirPlay control |
| `expo-screen-capture`, `expo-screen-orientation` | `apps/mobile` | FLAG_SECURE / capture state; in-app fullscreen |
| `@kesha-antonov/react-native-background-downloader` (or fallback per spike) | `apps/mobile` | Background, resumable downloads |

No Bunny SDK: the adapter uses `fetch` and `node:crypto`. Mobile app base libraries come
from the react-native-mobile-app skill, not from this feature.

## Review focus

1. **Refund cascade**: refunding a purchase revokes every share derived from it, their
   downloads, and the next playback for all of them — in one transaction.
2. **Provider leakage**: no Bunny URL, field or token format outside the adapter (grep in
   CI) and the client contract is unchanged when the fake provider is the default.
3. **Signed URLs never logged**, including in errors and audit.
4. **Webhook trust**: bad signature stores nothing; the worker always reads the provider
   state; transitions are forward-only and idempotent.
5. **Watermark in every mode**: web fullscreen, mobile in-app fullscreen, offline.
6. **Offline expiry and wipe**: expired downloads cannot play offline; logout and
   `remove` answers delete files and records.
