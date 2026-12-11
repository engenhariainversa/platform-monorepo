# Design Document: Video Library — Lesson Hosting and Playback

Card: **to be assigned** · Status: **draft, awaiting Pedro's approval** · Date: 2026-12-11

Sequence agreed with Pedro: (1) rebrand and public brand page, (2) align the system with
the deploy-kit skills, (3) **this spec**. Implementation starts only after Pedro approves
this document and the plan
([`../plans/2026-12-11-video-library.md`](../plans/2026-12-11-video-library.md)).

## 1. Summary

Engenharia Inversa sells video courses, consumed on the web and in a React Native app.
This spec covers hosting the lesson videos, playing them back on web and mobile, and
offline downloads on mobile, with access checked on the backend on every playback and
revocable (refund, revoked share).

Courses have not been recorded yet: there is **no migration of existing videos**.

### Goals

1. A **video provider abstraction** on the backend; Bunny Stream is the first and only
   adapter. Nothing outside the adapter knows Bunny exists.
2. A `Video` entity separate from `Lesson`, recording which provider hosts each video.
3. Upload from the CMS straight to the provider, with processing status kept in sync by
   webhook.
4. Provider-neutral client contract: playback (signed HLS URL), download (signed file
   URL, mobile only) and offline revalidation.
5. Own player on web and mobile with a **dynamic watermark** (user identifier, moving
   every few seconds) in every mode: web, mobile online, mobile offline.
6. Mobile offline downloads: queue, progress, pause/resume, background, internal storage
   excluded from backup, expiry, revalidation, wipe on logout, management screen.
7. An architecture where DRM, live streaming and a second provider can be added without
   reworking the rest.

### Success criteria

- Swapping the provider in a test (fake provider) runs the full flow — create upload,
  webhook, playback, download — with no change outside the provider registry.
- A refunded purchase makes the next `requestLessonPlayback` fail for the buyer **and**
  for everyone they shared with, and the next revalidation tells their devices to delete
  the downloads.
- No signed URL appears in any log line, error report or audit record (asserted by test).
- `grep -ri bunny` outside `apps/backend/src/video/providers/bunny/`, env/config files
  and docs returns nothing.
- The watermark is visible in web fullscreen, mobile in-app fullscreen and offline
  playback (manual checklist on physical devices).

### Non-goals (this version)

DRM (Widevine, FairPlay, PlayReady); live streaming (only the model and the interface are
prepared); adapters for other providers; offline on the web; encrypting downloaded files;
watermark burned into the video; protection against rooted/jailbroken devices (see §11).

---

## 2. Current state of the repository (2026-12-11)

Explored before writing this spec. What the original brief assumed but **does not exist**:

| Assumed | Reality |
|---|---|
| Courses, lessons, purchases, shares, refunds | None. `packages/database/prisma/schema.prisma` has CMS users, roles, landing content, `Episode` (YouTube links on the landing) and presentations. |
| Student accounts | Every `User` is staff (CMS login, `setupAdmin`). No signup. |
| Logged-in student web area | None. `PresentationVisibility.MEMBERS` "behaves as PRIVATE until the members area exists". |
| React Native app | None. No `apps/mobile`. |
| Internal event log tool | Nothing in the repo. |

What exists and is reused: NestJS 11 + GraphQL code-first (Apollo) + Prisma 5 + Postgres,
JWT and API-key auth, roles and permissions, Vitest + SWC, Next.js CMS (4051) and landing
(4052), `@repo/ui`, `@repo/graphql`, REST upload with multer, GraphQL subscriptions over
`graphql-ws`.

Step (2) of the sequence aligns the backend with `deploy-kit:nestjs-api-baseline`,
`postgres-jobs-webhooks` and `monorepo-setup`. This spec **assumes** these pieces from
that work; any that are still missing when implementation starts are added, minimal, in
Phase 0 of the plan:

- `apps/backend/src/config/env.ts` (zod-validated env, `import { env }`).
- Error catalog `ERROR_CODES` in `@repo/api-contract/errors`, `AppError`,
  `formatGraphQLError`, REST `ProblemFilter`; never 502/504.
- Permission table + `@Can()` + `permissions.spec.ts` matrix.
- `ThrottlerModule` buckets (`default`, `user`, `ipStrict`).
- `InboundEvent` table + `PgQueueWorker` + `drain()` for tests; `rawBody: true`.
- `AuditLog` with `sanitizeMetadata`.
- Backend e2e on a `<db>_test` database; `fakeFetch` for provider adapters.
- `@repo/brand` tokens (from step 1) for every colour in new UI.

---

## 3. Decision log

| # | Decision | Alternatives rejected |
|---|---|---|
| V1 | Bunny Stream first; provider behind `VideoProvider`; provider chosen **per record** (`Video.provider`) through a registry | Global provider switch; Bunny ids on `Lesson` |
| V2 | Protection v1 = signed URL + dynamic watermark; no DRM | DRM day zero |
| V3 | Bunny CDN **token authentication with the token in the path, HMAC-SHA256 (`HS256-`)**, `token_path=/{videoId}/` so playlists and segments inherit it | Embed view token / Bunny iframe player (forbidden: own player); legacy plain-SHA256 token (Bunny moved every signer to HMAC on 2026-04-01; legacy acceptance unverified) |
| V4 | Upload from the CMS browser **directly to the provider** by TUS, with a short-lived signature minted by the backend | Proxying video bytes through our server (bandwidth, disk, nginx limits) |
| V5 | Webhook only *names* the video; a queue worker **reads the state from the provider** and applies forward-only transitions | Trusting the webhook body |
| V6 | Download = provider MP4 rendition at **720p** (MP4 fallback enabled before any upload) | Downloading HLS segments to disk |
| V7 | Playback/download issued by **GraphQL mutations** (side effects, never cached by Apollo); webhook stays REST | REST for playback |
| V8 | The signed CDN URL carries its token in the path — a **documented exception** to the skill rule "never a token in the query string": the token is per video, short-lived, reveals no user credential, and is never logged | Proxying playback through our server to keep Bearer auth |
| V9 | Offline validity is **renewed by each successful online revalidation** (sliding window) | Fixed validity from download date (active users would lose downloads every 15 days) |
| V10 | Policies (watermark field, offline validity, shared-download rule, device limit, URL TTLs) are **env config with defaults**, read through one `VideoPolicy` object | Hard-coded constants; CMS settings table (can come later behind the same object) |
| V11 | Watermark text is decided by the **backend** and returned with playback/download, so clients never choose the identifier | Client builds the text from the session |
| V12 | Local file access on mobile goes through `LocalMediaStore`; v1 implementation is plaintext | Calling the file system from the player |
| V13 | Contract carries `drm: PlaybackDrm` (always `null` in v1) and `format` enum, so DRM later is additive | Adding fields when DRM arrives (breaks old app builds) |

### 3.1 Product decisions pending Pedro

Recorded with the recommended default; the plan follows the default unless Pedro says
otherwise.

| # | Question | Recommended default |
|---|---|---|
| P1 | Courses / purchase / share do not exist. Build a minimal access model now (no payment gateway; purchase and refund as CMS/admin actions) or wait for a separate spec? | **Minimal model now** (§5.1). Without it, refund and revoked share cannot be tested. Payment integration gets its own spec. |
| P2 | Where does the logged-in student web area live? | **New app `apps/web`, port 4053**, on the `@repo/ui/shell` (spa-app-shell skill), separate from the public landing. |
| P3 | No mobile app exists. Create `apps/mobile` (Expo, per the react-native-mobile-app skill) as part of this work? | **Yes**, as Phase 5's first task; phases 5–6 depend on it. |
| P4 | What is the "internal event log tool"? | Until named: a `PlaybackEventSink` port with a Postgres implementation (`PlaybackEvent` table). Swapping to the real tool touches only the sink. |
| P5 | Who may share a course, with how many people, and how is a share created/revoked? | Out of this spec; the model supports it. CMS action "conceder acesso compartilhado" for now. |

Brief's open points, implemented as config defaults (V10):

| Setting | Default |
|---|---|
| Watermark identifier | user's e-mail (never full CPF) |
| Offline validity without connection | 15 days |
| Share recipients can download offline | no |
| Devices with downloads per account | 2 |

---

## 4. Provider abstraction (backend)

### 4.1 Module layout

```
apps/backend/src/video/
  video.module.ts
  video-provider.ts              # interface + neutral types (no vendor names)
  video-provider.registry.ts     # resolves an adapter from Video.provider
  video-provider.errors.ts       # VideoOperationUnsupportedError, ProviderUnavailableError, ProviderRejectedError
  video-policy.ts                # V10 config object
  videos.service.ts              # Video CRUD, status transitions
  video-sync.worker.ts           # PgQueueWorker: reads provider state, updates Video
  video-webhook.controller.ts    # POST /webhooks/video/:provider (REST)
  providers/
    bunny/                       # the ONLY place with Bunny URLs, field names, token format
      bunny.provider.ts
      bunny-token.ts             # HS256 path-token signer
      bunny-tus.ts               # TUS signature
      bunny-webhook.ts           # signature check + payload parsing
      bunny-status.ts            # Bunny status codes -> VideoStatus
      bunny.config.ts            # reads BUNNY_STREAM_* from env
      fixtures/                  # hand-written from the docs
    fake/
      fake.provider.ts           # used by tests (and dev with VIDEO_PROVIDER_FAKE=1)
```

### 4.2 Interface

```ts
export type VideoProviderKey = "BUNNY"; // Prisma enum; FAKE exists only in tests
export type VideoStatus = "UPLOADING" | "PROCESSING" | "READY" | "FAILED";
export type StreamFormat = "HLS";        // DASH later, additive

export interface VideoProviderCapabilities {
  download: boolean;
  live: boolean;   // Bunny adapter reports false until live is implemented
  drm: boolean;    // false in v1
}

export interface CreatedUpload {
  externalId: string;
  upload: {
    protocol: "TUS";
    endpoint: string;
    headers: Record<string, string>;   // opaque to the CMS: sent as-is
    metadata: Record<string, string>;
    expiresAt: Date;
  };
}

export interface ProviderVideoState {
  status: VideoStatus;
  durationSec: number | null;
  downloadAvailable: boolean;          // a downloadable rendition exists
  downloadSizeBytes: number | null;
  failureReason: string | null;        // short, sanitized
}

export type VideoProviderEvent = {
  provider: VideoProviderKey;
  deliveryId: string;                  // provider's event id, for dedupe
  externalId: string;
  hint: "PROCESSING" | "READY" | "FAILED" | "DELETED" | "IGNORED";
  occurredAt: Date;
};

export interface SignedSource {
  url: string;
  expiresAt: Date;
}

export interface VideoProvider {
  readonly key: VideoProviderKey;
  capabilities(): VideoProviderCapabilities;
  createUpload(input: { title: string; ttlSec: number }): Promise<CreatedUpload>;
  getState(externalId: string): Promise<ProviderVideoState>;
  /** Verifies authenticity and parses; throws WebhookRejectedError on a bad signature. */
  parseWebhook(req: { headers: Record<string, string | undefined>; rawBody: Buffer }): VideoProviderEvent;
  playbackSource(externalId: string, opts: { ttlSec: number }): Promise<SignedSource & { format: StreamFormat }>;
  downloadSource(externalId: string, opts: { ttlSec: number }): Promise<SignedSource>;
  deleteVideo(externalId: string): Promise<void>;
}
```

Rules:

- **Unsupported operation**: callers check `capabilities()`; an adapter that is still
  called for an unsupported operation throws `VideoOperationUnsupportedError`. Both map to
  the business error `VIDEO_OPERATION_UNSUPPORTED` (422), never a generic 500.
- **Provider failures**: 5xx/429/timeouts → `PROVIDER_UNAVAILABLE` (503 + `Retry-After`);
  4xx → `PROVIDER_REJECTED` (422). Third-party messages are never logged or returned.
- **Registry**: `VideoProviderRegistry.for(video.provider)`; new videos use
  `VIDEO_DEFAULT_PROVIDER` (default `BUNNY`). Adding a provider = one adapter + one enum
  value + one registry entry.
- **Live**: `Video.kind = LIVE` exists in the schema; no live operations in the
  interface yet. When live lands, it gets its own optional interface
  (`LiveVideoProvider`) checked through `capabilities().live`.
- **DRM**: when it lands, `playbackSource` returns an optional `drm` descriptor (key
  system, license URL, certificate URL) that the contract already carries as `null` (V13).

### 4.3 Bunny adapter specifics (verified against the docs on 2026-12-11)

Sources: bunny.net/docs `cdn/security/token-authentication/advanced`, `stream/security`,
`stream/storage-structure`, `stream/mp4-downloads`, `stream/tus-resumable-uploads`,
`stream/webhooks`, the Stream and Core OpenAPI specs, and the official signer repo
`BunnyWay/BunnyCDN.TokenAuthentication` (`nodejs/token.js`). **Re-check before coding.**

- **Playback URL**: `https://{BUNNY_STREAM_CDN_HOST}/{videoId}/playlist.m3u8`, signed as a
  path token: `https://{host}/bcdn_token={token}&token_path=%2F{videoId}%2F&expires={exp}/{videoId}/playlist.m3u8`
  (exact parameter order as the official Node signer).
  `token = "HS256-" + Base64URL(HMAC-SHA256(key = BUNNY_STREAM_TOKEN_KEY, msg = signature_path + expires + signing_data))`,
  where `signature_path = token_path`, `signing_data` = the non-token params sorted and
  joined `k=v&…` with raw values; Base64URL without `=`. No IP binding by default
  (mobile IPs change); `VIDEO_BIND_IP=1` would add the `1-` flag and require the pull zone
  IP setting.
- **Download URL**: `https://{host}/{videoId}/play_720p.mp4`, signed the same way with
  `token_path=/{videoId}/`.
- **Size of the MP4**: the API gives only per-category storage, not per-file size; the
  adapter does a signed `HEAD` on `play_720p.mp4` when the video becomes READY and
  reports `Content-Length` as `downloadSizeBytes`.
- **Status** (video API `status`): 0 Created → `UPLOADING`; 1 Uploaded, 2 Processing,
  3 Transcoding, 7 JitSegmenting, 8 JitPlaylistsCreated → `PROCESSING`; 4 Finished →
  `READY`; 5 Error, 6 UploadFailed → `FAILED`. `length` → `durationSec`.
  `downloadAvailable = hasMP4Fallback && availableResolutions includes 720p`.
- **Upload**: `POST https://video.bunnycdn.com/library/{libraryId}/videos` (`AccessKey`)
  creates the video (`guid` = externalId); the CMS uploads to
  `https://video.bunnycdn.com/tusupload` with headers `AuthorizationSignature =
  sha256_hex(libraryId + apiKey + expire + videoId)`, `AuthorizationExpire`, `VideoId`,
  `LibraryId`, metadata `filetype`, `title`. The API key never leaves the backend; only
  the derived signature does.
- **Webhook**: body `{ VideoLibraryId, VideoGuid, Status, EventId, Timestamp, … }`.
  Verify `X-BunnyStream-Signature` = hex HMAC-SHA256 of the raw body keyed with the
  library **read-only API key** (`X-BunnyStream-Signature-Version: v1`), constant-time.
  Webhook status codes differ from API status codes (3 Finished, 5 Failed, 32
  VideoDeleted, …); they only produce the `hint`, the worker reads the real state.
  `EventId` → `deliveryId`.
- **Delete**: `DELETE /library/{libraryId}/videos/{videoId}`.
- **Capabilities**: `{ download: true, live: false, drm: false }`.

### 4.4 Bunny library configuration

Done once per environment by an idempotent script, `scripts/video/bunny-setup.ts`, run by
hand with an **account** API key passed in the environment of that one command
(`BUNNY_ACCOUNT_API_KEY`, never stored in `.env` or the server). It:

1. Updates the video library (`POST https://api.bunny.net/videolibrary/{id}`):
   `EnableMP4Fallback: true`, `EnabledResolutions` including `720p`,
   `KeepOriginalFiles: true` (allows re-encoding later), `WebhookUrl:
   https://<api host>/webhooks/video/bunny`, `PlayerTokenAuthenticationEnabled` left as is
   (we do not use the embed player), `EnableDRM: false`.
2. Updates the library's pull zone (`POST /pullzone/{PullZoneId}`):
   `ZoneSecurityEnabled: true` (token authentication), `BlockRootPathAccess: true`.
3. Prints, never logs to a file, the values to put in the secrets:
   `BUNNY_STREAM_TOKEN_KEY` = pull zone `ZoneSecurityKey`, library `ApiKey`,
   `ReadOnlyApiKey`, CDN hostname.
4. Verifies from outside: unsigned `playlist.m3u8` → 403; signed → 200; signed segment
   under the same `token_path` → 200; expired → 403.

Manual checklist in `docs/infra/video-bunny.md` for what the API does not expose (the
dashboard toggle "Block direct URL file access", if still separate) and for the order:
**MP4 fallback must be on before the first upload** (only later uploads get MP4s).

### 4.5 Environment

Backend runtime (added to `env.ts`, `.env.example`, both compose files, deploy secrets,
and the secrets list in `CLAUDE.md`):

| Variable | Purpose |
|---|---|
| `VIDEO_DEFAULT_PROVIDER` | `BUNNY` |
| `BUNNY_STREAM_LIBRARY_ID` | library id |
| `BUNNY_STREAM_API_KEY` | library API key (create/delete/read, TUS signature) |
| `BUNNY_STREAM_READONLY_API_KEY` | webhook signature verification |
| `BUNNY_STREAM_CDN_HOST` | pull zone hostname |
| `BUNNY_STREAM_TOKEN_KEY` | pull zone security key (URL signing) |
| `VIDEO_WATERMARK_IDENTIFIER` | `email` \| `username` (default `email`) |
| `VIDEO_OFFLINE_VALIDITY_DAYS` | `15` |
| `VIDEO_SHARED_CAN_DOWNLOAD` | `false` |
| `VIDEO_MAX_DOWNLOAD_DEVICES` | `2` |
| `VIDEO_PLAYBACK_URL_TTL_SECONDS` | `14400` (4 h) |
| `VIDEO_DOWNLOAD_URL_TTL_SECONDS` | `3600` |
| `VIDEO_UPLOAD_TTL_SECONDS` | `86400` |
| `VIDEO_SYNC_DISABLED`, `VIDEO_SYNC_POLL_MS` | worker toggles |

Bunny variables are read only by `bunny.config.ts`; the backend boots without them when
`VIDEO_PROVIDER_FAKE=1` (tests, local dev without an account).

---

## 5. Data model

One Prisma file per domain (`packages/database/prisma/models/`), additive migrations only.

### 5.1 Courses and access (P1 default)

```prisma
model Course {
  id          String    @id @default(uuid())
  slug        String    @unique
  title       String
  description String    @default("")
  publishedAt DateTime? @map("published_at")
  lessons     Lesson[]
  accesses    CourseAccess[]
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")
  @@map("courses")
}

model Lesson {
  id        String   @id @default(uuid())
  courseId  String   @map("course_id")
  course    Course   @relation(fields: [courseId], references: [id], onDelete: Cascade)
  order     Int      @default(0)
  title     String
  videoId   String?  @unique @map("video_id")
  video     Video?   @relation(fields: [videoId], references: [id], onDelete: SetNull)
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  @@index([courseId, order])
  @@map("lessons")
}

enum CourseAccessKind { PURCHASE SHARE }
enum CourseAccessRevokeReason { REFUND SHARE_REVOKED SOURCE_REVOKED ADMIN }

model CourseAccess {
  id             String    @id @default(uuid())
  userId         String    @map("user_id")
  courseId       String    @map("course_id")
  kind           CourseAccessKind
  // SHARE rows point at the PURCHASE they come from.
  sourceAccessId String?   @map("source_access_id")
  grantedById    String?   @map("granted_by_id")
  revokedAt      DateTime? @map("revoked_at")
  revokeReason   CourseAccessRevokeReason? @map("revoke_reason")
  createdAt      DateTime  @default(now()) @map("created_at")
  @@index([userId, courseId])
  @@map("course_accesses")
}
```

- At most one **active** row per `(userId, courseId, kind)`: partial unique index in the
  migration SQL (`WHERE revoked_at IS NULL`).
- **Refund** = `revokeAccess(purchaseId, REFUND)`: in one transaction, revoke the purchase
  and every active `SHARE` whose `sourceAccessId` is it (`SOURCE_REVOKED`), and revoke the
  `OfflineDownload` rows of all affected users for that course. Audit logged.
- `AccessService.canWatch(userId, lessonId)` is the **single** source of truth: lesson's
  course published, and an active `PURCHASE`, or an active `SHARE` whose source is still
  active (checked again, defense in depth). Staff roles with `video.preview` permission
  can watch any lesson (CMS preview).
- `canDownload` = `canWatch` and (`PURCHASE`, or `SHARE` with `VIDEO_SHARED_CAN_DOWNLOAD`).
- Students are `User`s with a new system role `student`, no CMS permissions.

### 5.2 Video

```prisma
enum VideoProvider { BUNNY }
enum VideoKind { RECORDED LIVE }
enum VideoStatus { UPLOADING PROCESSING READY FAILED }

model Video {
  id                String        @id @default(uuid())
  provider          VideoProvider
  externalId        String        @map("external_id")
  kind              VideoKind     @default(RECORDED)
  status            VideoStatus   @default(UPLOADING)
  title             String
  durationSec       Int?          @map("duration_sec")
  downloadAvailable Boolean       @default(false) @map("download_available")
  downloadSizeBytes BigInt?       @map("download_size_bytes")
  failureReason     String?       @map("failure_reason")
  statusSyncedAt    DateTime?     @map("status_synced_at")
  deletedAt         DateTime?     @map("deleted_at")
  lesson            Lesson?
  createdAt         DateTime      @default(now()) @map("created_at")
  updatedAt         DateTime      @updatedAt @map("updated_at")
  @@unique([provider, externalId])
  @@map("videos")
}
```

Transitions are forward-only (`UPLOADING → PROCESSING → READY|FAILED`; `FAILED` only from
a fresh upload), applied with `updateMany where status in (...)`. `LIVE` is never created
in v1 (the create mutation rejects it).

### 5.3 Downloads, progress, events

```prisma
model DownloadDevice {
  id          String   @id @default(uuid())
  userId      String   @map("user_id")
  installId   String   @map("install_id")   // UUID generated by the app on first run
  platform    String                         // ios | android
  label       String   @default("")
  lastSeenAt  DateTime @default(now()) @map("last_seen_at")
  createdAt   DateTime @default(now()) @map("created_at")
  downloads   OfflineDownload[]
  @@unique([userId, installId])
  @@map("download_devices")
}

model OfflineDownload {
  id          String    @id @default(uuid())
  userId      String    @map("user_id")
  deviceId    String    @map("device_id")
  device      DownloadDevice @relation(fields: [deviceId], references: [id], onDelete: Cascade)
  lessonId    String    @map("lesson_id")
  videoId     String    @map("video_id")
  validUntil  DateTime  @map("valid_until")
  releasedAt  DateTime? @map("released_at")  // user removed it on the device
  revokedAt   DateTime? @map("revoked_at")   // backend decided (refund, video replaced, …)
  createdAt   DateTime  @default(now()) @map("created_at")
  @@index([userId, deviceId])
  @@map("offline_downloads")
}

model LessonProgress {
  userId      String   @map("user_id")
  lessonId    String   @map("lesson_id")
  positionSec Int      @map("position_sec")
  completedAt DateTime? @map("completed_at")
  updatedAt   DateTime @updatedAt @map("updated_at")
  @@id([userId, lessonId])
  @@map("lesson_progress")
}

model PlaybackEvent {          // P4 default sink
  id         String   @id      // client-generated UUID = idempotency key
  userId     String   @map("user_id")
  lessonId   String   @map("lesson_id")
  type       String               // play | pause | seek | ended | error | heartbeat | download_* 
  positionSec Int?    @map("position_sec")
  mode       String               // web | mobile_online | mobile_offline
  occurredAt DateTime @map("occurred_at")
  receivedAt DateTime @default(now()) @map("received_at")
  @@index([userId, lessonId])
  @@map("playback_events")
}
```

**Device limit**: a device "has downloads" when it has at least one `OfflineDownload`
not released, not revoked and not expired. A new device beyond
`VIDEO_MAX_DOWNLOAD_DEVICES` gets `DOWNLOAD_DEVICE_LIMIT_REACHED`; the error lists the
other devices so the app can tell the user to remove downloads there (or, later, revoke a
device remotely).

---

## 6. Contract

GraphQL, provider-neutral. Types go to `@repo/graphql/video` (per-domain subpath).

```graphql
enum StreamFormat { HLS }
enum PlaybackMode { WEB MOBILE_ONLINE MOBILE_OFFLINE }

type Watermark { text: String! }
type PlaybackDrm { keySystem: String!, licenseUrl: String!, certificateUrl: String }

type LessonPlayback {
  format: StreamFormat!
  url: String!
  expiresAt: DateTime!
  drm: PlaybackDrm          # always null in v1
  watermark: Watermark!
  resumeAtSec: Int!
}

type LessonDownload {
  downloadId: ID!
  url: String!
  sizeBytes: Float!
  urlExpiresAt: DateTime!
  offlineValidUntil: DateTime!
  watermark: Watermark!
  durationSec: Int!
}

type DownloadRevalidation {
  keep: [KeptDownload!]!     # { downloadId, offlineValidUntil }
  remove: [ID!]!
}

type VideoUploadTicket {     # CMS only
  videoId: ID!
  protocol: String!          # "TUS"
  endpoint: String!
  headers: JSON!
  metadata: JSON!
  expiresAt: DateTime!
}

type Mutation {
  requestLessonPlayback(lessonId: ID!): LessonPlayback!
  requestLessonDownload(input: RequestLessonDownloadInput!): LessonDownload!  # lessonId, installId, platform, deviceLabel
  revalidateDownloads(input: RevalidateDownloadsInput!): DownloadRevalidation! # installId, downloadIds
  releaseDownload(downloadId: ID!): Boolean!
  saveLessonProgress(input: SaveLessonProgressInput!): Boolean!               # lessonId, positionSec, completed
  recordPlaybackEvents(events: [PlaybackEventInput!]!): Int!                   # batched, idempotent by id

  # CMS (permissions video.manage)
  createVideoUpload(input: CreateVideoUploadInput!): VideoUploadTicket!       # title, lessonId?
  attachVideoToLesson(lessonId: ID!, videoId: ID!): Lesson!
  deleteVideo(videoId: ID!): Boolean!
  refreshVideoStatus(videoId: ID!): Video!
}
```

- `requestLessonDownload` re-issued for the same lesson and device returns the **same**
  `downloadId` with a fresh URL (resume after URL expiry).
- `revalidateDownloads` answers `keep` (renewed `offlineValidUntil`, V9) when the download
  is active, access still allows download, the lesson still points to the same video, and
  the video is READY; otherwise `remove`. Unknown ids → `remove`.
- Errors (added to `ERROR_CODES`): `COURSE_ACCESS_REQUIRED` (403), `VIDEO_NOT_READY`
  (409), `VIDEO_OPERATION_UNSUPPORTED` (422), `DOWNLOAD_NOT_ALLOWED` (403),
  `DOWNLOAD_DEVICE_LIMIT_REACHED` (409), `PROVIDER_UNAVAILABLE` (503),
  `PROVIDER_REJECTED` (422). A lesson the user cannot see at all → `NOT_FOUND`.
- Rate limits: playback and download under the `user` bucket, plus a tighter per-user
  limit on `requestLessonDownload`.
- **Signed URLs are never logged**: no response logging; Apollo plugin and
  `formatGraphQLError` never echo results; audit metadata goes through `sanitizeMetadata`
  (extended to strip `bcdn_token` and any `url` key from video responses); a test asserts
  the logger spy never sees the URL. Apollo clients use `fetchPolicy: "no-cache"` for
  these mutations.

### 6.1 Webhook endpoint (REST)

`POST /webhooks/video/:provider` with `@SkipThrottle({ ipStrict: true })`:

1. Registry resolves the provider; unknown → 404.
2. `provider.parseWebhook({ headers, rawBody })`; bad signature → 401, nothing stored.
3. Store in `InboundEvent` (`@@unique([provider, deliveryId])`, allowlisted headers);
   duplicate → `200 { duplicate: true }`.
4. Reply 200 and `kick()` the `VideoSyncWorker`.

`VideoSyncWorker.handle(event)`: find `Video` by `(provider, externalId)` (unknown → done,
logged as ignored); `getState()`; apply forward-only transition; on READY store duration,
`downloadAvailable`, size; publish `videoStatusChanged` on the PubSub for the CMS.
Provider 5xx/429 → retry with backoff; 404 → `FAILED` with reason. A reconciliation job
every 15 min syncs videos stuck in `UPLOADING`/`PROCESSING` for more than 30 min
(`deliveryId = reconcile:<videoId>:<status>`).

---

## 7. CMS (upload)

- New section **Cursos** (`/dashboard/courses`): course list/editor, lessons ordered like
  episodes, each lesson with a video slot.
- Upload: `createVideoUpload` → `tus-js-client` uploads the file straight to the endpoint
  with the opaque headers/metadata; progress bar; resumable after a page reload
  (`tus-js-client` fingerprint in `localStorage`). The CMS never sees a provider name.
- Status badge per lesson (Enviando / Processando / Pronto / Erro) live through the
  `videoStatusChanged` subscription, with a "Atualizar status" fallback
  (`refreshVideoStatus`).
- Preview player = the same web player (§8), for staff with `video.preview`.
- Course access screen: grant purchase, grant share (P5), revoke / refund with
  confirmation showing how many shares and devices will be affected.

---

## 8. Web player (`apps/web`, P2 default)

- Route `/(shell)/cursos/[slug]/aulas/[lessonId]`, under the app shell (`PageBar`, brand
  tokens, full width).
- `LessonPlayer` (in `@repo/ui/video`): `<video>` + **hls.js** (native HLS on Safari),
  own controls; no iframe, no provider player.
- `<video disablePictureInPicture disableRemotePlayback x-webkit-airplay="deny"
  controlsList="nodownload noremoteplayback">`.
- **Fullscreen**: `requestFullscreen()` on the player **container** (video + watermark +
  controls), never on the `<video>`; on iPhone Safari (no element fullscreen) a CSS
  "pseudo-fullscreen" fixed overlay. Double-click / `f` key toggle.
- **Watermark** (`@repo/ui/video/watermark.tsx`, the only web watermark component):
  absolutely positioned text, `opacity ≈ 0.35`, `pointer-events: none`, `user-select:
  none`, jumps to a random position inside a safe inset every `5 s` (configurable prop),
  re-attached by a `MutationObserver` if removed from the DOM.
- **URL expiry**: on a 403 from the CDN or `expiresAt` within 2 min while playing, call
  `requestLessonPlayback` again and resume at the current position.
- Progress: `saveLessonProgress` every 15 s, on pause, on `visibilitychange` and on
  `ended`; resume from `resumeAtSec`. Events batched to `recordPlaybackEvents`.
- Web offline: none (no service worker caching of media).

---

## 9. Mobile player (`apps/mobile`, P3 default)

App created per `deploy-kit:react-native-mobile-app` (Expo SDK 57, expo-router, dev
build, NativeWind, MVVM, zustand, MMKV, SecureStore vault). Feature folders:
`src/features/lesson-player/` and `src/features/downloads/`.

- Player: **react-native-video** (version validated against SDK 57 in a spike), own
  controls, `controls={false}`.
- PiP and AirPlay off: `enterPictureInPictureOnLeave={false}`,
  `allowsExternalPlayback={false}` (and the equivalent props of the chosen version).
- **Fullscreen inside the app**: the player screen expands its container to the whole
  window and rotates with `expo-screen-orientation`; status bar hidden. The native
  fullscreen (`presentFullscreenPlayer`) is never called, because on iOS it hides the
  overlay.
- **Watermark**: one `Watermark` component (`src/features/lesson-player/view/watermark.tsx`)
  used by online and offline playback; same behaviour as web; text from the backend
  (stored in the local download record for offline).
- **Android**: `FLAG_SECURE` while the player screen is focused (`expo-screen-capture`
  `usePreventScreenCapture`).
- **iOS**: detect screen recording / mirroring and pause while it lasts. Spike decides
  between `expo-screen-capture` (if SDK 57 exposes capture-state changes) and a small
  local Expo module (`modules/capture-guard`) observing `UIScreen.capturedDidChange`
  (`sceneCaptureState` on iOS 17+). Resume is manual after capture stops.
- Progress and events as on web, with `mode` = `MOBILE_ONLINE` / `MOBILE_OFFLINE`;
  offline events and progress go through the app's offline sync queue
  (`createSyncQueueStore`, client UUID = idempotency key).
- `m.` web build: the player has a `.web.tsx` sibling using the web `LessonPlayer`
  approach (hls.js); the downloads feature is hidden on web.

---

## 10. Offline downloads (mobile only)

- **Download engine**: background, pausable, resumable downloads with a native
  downloader (candidate `@kesha-antonov/react-native-background-downloader`; spike
  validates SDK 57 / new architecture, iOS background `URLSession` and Android
  resume; fallback `expo-file-system` resumable downloads with foreground-only
  continuation documented as a limitation).
- Queue: one active download at a time (configurable), others queued; states
  `queued | downloading | paused | completed | failed | expired`.
- If the signed URL expires mid-download, the app calls `requestLessonDownload` again
  (same `downloadId`) and resumes from the byte offset.
- **Storage**: app-internal directory (iOS `Library/Application Support/downloads`,
  Android `filesDir/downloads`), never the gallery or shared storage; excluded from backup
  (iOS `isExcludedFromBackup` set by the local Expo module; Android
  `dataExtractionRules`/`fullBackupContent` exclusion via a config plugin).
- **`LocalMediaStore`** (the only code touching the files):

  ```ts
  interface LocalMediaStore {
    start(d: { downloadId: string; url: string; sizeBytes: number }): DownloadHandle;
    resume(downloadId: string, freshUrl: string): DownloadHandle;
    pause(downloadId: string): Promise<void>;
    playableSource(downloadId: string): Promise<{ uri: string }>; // future: decrypt / DRM license
    remove(downloadId: string): Promise<void>;
    removeAll(): Promise<void>;
    usageBytes(): Promise<number>;
  }
  ```

  v1 implementation writes plaintext; encryption at rest or DRM later replaces only this
  implementation (and `playableSource`).
- **Local registry** (zustand store persisted in MMKV): per download `downloadId`,
  `lessonId`, `courseId`, `userId`, `downloadedAt`, `offlineValidUntil`, `sizeBytes`,
  `durationSec`, `watermarkText`, `state`, `bytesDone`.
- **Revalidation**: on `appForeground` with connectivity (and after login), call
  `revalidateDownloads` with all local ids; delete every `remove`, update
  `offlineValidUntil` for every `keep`.
- **Offline gate**: without connection, a download whose `offlineValidUntil` has passed
  cannot be played ("Conecte-se para renovar este download"); expiry is checked against
  the device clock, and a clock moved backwards beyond the last seen server time is
  treated as expired.
- **Logout**: `sessionEnded` → `LocalMediaStore.removeAll()`, registry reset (best effort
  `releaseDownload` calls queued before the token is dropped).
- **Downloads screen**: list grouped by course, size per item, total space used, free
  space on device, remove one / remove all (each removal calls `releaseDownload`).
- Download permission UX: buttons hidden when `canDownload` is false; device limit error
  shows the other device labels.

---

## 11. Security notes and accepted limitations

- **Revocation latency**: a playback URL already issued keeps working until it expires
  (`VIDEO_PLAYBACK_URL_TTL_SECONDS`, 4 h); an offline download keeps working until the
  device revalidates or `offlineValidUntil` passes. Accepted; both are config.
- **Rooted / jailbroken devices** can copy the plaintext MP4 without the watermark (no
  DRM, no encryption at rest). Accepted for v1; `LocalMediaStore` is the seam to fix it.
- The CDN URL itself is shareable until it expires; the watermark is the deterrent, the
  short TTL the limit. Optional IP binding (`VIDEO_BIND_IP`) exists if abuse appears.
- No secret reaches a client: only signed URLs and the TUS signature for one video.

---

## 12. Testing

Backend (Vitest; e2e on the test database; Bunny via `fakeFetch` and doc fixtures):

- **URL signing**: `bunny-token.test.ts` — known vector from the official signer repo;
  token path covers playlist and segment paths; expiry; Base64URL without padding;
  parameter order; IP flag off by default.
- **TUS signature** and **webhook signature** (valid, tampered body, wrong key, missing
  header, constant-time compare).
- **Status mapping** for every Bunny API status, and webhook hints.
- **Access**: purchase watches; share watches; refund revokes buyer **and** shares
  (including shares created after another share was revoked); revoked share alone;
  share whose source was revoked directly in the DB still denied (defense in depth);
  unpublished course; lesson without video; video not READY; staff preview.
- **Downloads**: shared user denied by default and allowed when the policy flips;
  device limit; re-request returns same `downloadId`; revalidation keep/remove matrix
  (refund, video replaced, expired, released, unknown id); validity renewal.
- **Provider swap**: the whole flow with `FakeVideoProvider` registered as the default;
  a fake with `download: false` yields `VIDEO_OPERATION_UNSUPPORTED`; nothing outside
  the registry changes.
- **Webhook pipeline**: bad signature 401 and nothing stored; duplicate `EventId` →
  `duplicate: true`; worker reads provider state (body status ignored); forward-only
  transitions; out-of-order events; reconciliation job; `drain()`.
- **No URL in logs**: logger spy across playback, download, errors and audit.
- **Permissions matrix** for the new mutations; schema snapshot.

Clients:

- Web: watermark moves on its interval, stays inside the box, re-attaches when removed;
  fullscreen targets the container; URL refresh on expiry; progress throttling.
- Mobile (`logic` Jest project): downloads store (queue, pause/resume, URL refresh,
  revalidation apply, offline gate, clock rollback, logout wipe) with a fake
  `LocalMediaStore`; viewmodels with fake API.
- Manual, physical devices (README checklist): FLAG_SECURE blocks screenshots and
  recordings on Android; iOS recording pauses playback; watermark visible in in-app
  fullscreen and offline; AirPlay/PiP unavailable; download continues in background;
  files absent from device backup.

---

## 13. Risks

| Risk | Mitigation |
|---|---|
| Bunny token scheme changes again (already changed in 2026-04) | Signer isolated in `bunny-token.ts` with a doc-derived test vector; setup script verifies signed/unsigned from outside after each deploy |
| MP4 fallback enabled after first uploads | Setup script + checklist run before the CMS upload ships; `downloadAvailable` false surfaces it per video |
| react-native-video / background downloader incompatible with SDK 57 | Spikes are the first tasks of phases 5 and 6, before any feature code |
| Signed URL leaking to logs through a new plugin | Logger-spy test runs in CI |
| Access model (P1) diverges from the future payment spec | `CourseAccess` is source-agnostic; payment integration only creates/revokes rows |
