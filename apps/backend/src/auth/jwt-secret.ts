const DEV_SECRET = "ei-dev-secret-change-in-production-2024";

/**
 * The JWT signing secret. Production never falls back to the development
 * value, which is public in this repository: a missing secret stops the boot.
 */
export function jwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  if (env.JWT_SECRET) return env.JWT_SECRET;
  if (env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET is required in production");
  }
  return DEV_SECRET;
}
