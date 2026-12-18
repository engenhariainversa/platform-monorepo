import { join } from "path";
import { z } from "zod";

// Host runs read the repo-root .env (same path the ConfigModule used). A variable already set in the
// environment (compose, CI, tests) wins. No .env: only process.env.
try {
  process.loadEnvFile(join(process.cwd(), "../../.env"));
} catch {
  /* no .env */
}

/** Optional string where empty (`VAR=` in a .env) counts as absent. */
const optionalString = z
  .string()
  .optional()
  .transform((value) => (value && value.trim() !== "" ? value : undefined));

/** `true|1|yes|on` (any case) turns it on; anything else, absent included, is off. */
const booleanish = z
  .string()
  .optional()
  .transform((value) => ["true", "1", "yes", "on"].includes((value ?? "").trim().toLowerCase()));

/** Comma-separated list; empty = empty list. */
const csv = z
  .string()
  .optional()
  .transform((s) =>
    (s ?? "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
  );

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4050),
    DATABASE_URL: z.string().url(),
    // Signs the tokens of the app population (product login, none yet). No fallback: the
    // development value is public in this repo.
    JWT_SECRET: z.string().min(32),
    // Signs the staff (CMS) session tokens, audience `staff`. Must differ from JWT_SECRET: a token
    // of one population never passes the signature of the other (src/auth/realm.ts).
    STAFF_JWT_SECRET: z.string().min(32),
    // Emails allowed to create the first admin (setupAdmin) while the database has none. Empty:
    // refused in production, any email in development (a fresh dev database).
    STAFF_BOOTSTRAP_EMAILS: csv.transform((list) => list.map((email) => email.toLowerCase())),
    // Origins allowed by CORS and by the live websocket. Empty = any origin (dev only).
    CORS_ORIGINS: csv,
    // Public landing origin: presenter links point to <LANDING_URL>/apresentacoes/controle.
    LANDING_URL: optionalString
      .pipe(z.string().url().optional())
      .transform((url) => (url ?? "http://localhost:4052").replace(/\/+$/, "")),
    // Must match the uploads volume mount in both compose files.
    UPLOADS_DIR: optionalString.transform((dir) => dir ?? join(process.cwd(), "uploads")),
    // Google login (staff realm PR). Fake Google is for dev/e2e and refused in production.
    GOOGLE_CLIENT_ID: optionalString,
    GOOGLE_CLIENT_SECRET: optionalString,
    GOOGLE_REDIRECT_URIS: csv,
    AUTH_GOOGLE_FAKE: booleanish,
  })
  .superRefine((e, ctx) => {
    if (e.STAFF_JWT_SECRET === e.JWT_SECRET) {
      ctx.addIssue({ code: "custom", path: ["STAFF_JWT_SECRET"], message: "must differ from JWT_SECRET" });
    }
    if (e.NODE_ENV !== "production") return;
    if (e.AUTH_GOOGLE_FAKE) {
      ctx.addIssue({ code: "custom", path: ["AUTH_GOOGLE_FAKE"], message: "not allowed in production" });
    }
    if (e.CORS_ORIGINS.length === 0) {
      ctx.addIssue({ code: "custom", path: ["CORS_ORIGINS"], message: "required in production" });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Parses the environment. The error names each variable and the reason, never its value. */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n${lines.join("\n")}`);
  }
  // LANDING_URL is required in production: presenter links would point at localhost.
  if (result.data.NODE_ENV === "production" && !source.LANDING_URL?.trim()) {
    throw new Error("Invalid environment variables:\n  LANDING_URL: required in production");
  }
  return result.data;
}

/** Validated once, at boot: a bad variable stops the process before it listens. */
export const env: Env = parseEnv(process.env);
