import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const SECRET = "a".repeat(32);
const base = { DATABASE_URL: "postgresql://u:p@localhost:5432/db", JWT_SECRET: SECRET, STAFF_JWT_SECRET: "s".repeat(32) };
const production = {
  ...base,
  NODE_ENV: "production",
  CORS_ORIGINS: "https://cms.example.com, https://example.com",
  LANDING_URL: "https://example.com/",
};

describe("parseEnv", () => {
  it("accepts a development environment with defaults", () => {
    const env = parseEnv(base);
    expect(env.NODE_ENV).toBe("development");
    expect(env.PORT).toBe(4050);
    expect(env.CORS_ORIGINS).toEqual([]);
    expect(env.LANDING_URL).toBe("http://localhost:4052");
    expect(env.AUTH_GOOGLE_FAKE).toBe(false);
  });

  it("parses a production environment", () => {
    const env = parseEnv(production);
    expect(env.CORS_ORIGINS).toEqual(["https://cms.example.com", "https://example.com"]);
    expect(env.LANDING_URL).toBe("https://example.com");
  });

  it("refuses a missing or short JWT_SECRET, without echoing the value", () => {
    expect(() => parseEnv({ ...base, JWT_SECRET: undefined })).toThrow(/JWT_SECRET/);
    let message = "";
    try {
      parseEnv({ ...base, JWT_SECRET: "short-secret" });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/JWT_SECRET/);
    expect(message).not.toContain("short-secret");
  });

  it("reads STAFF_BOOTSTRAP_EMAILS as a lowercase list", () => {
    expect(parseEnv(base).STAFF_BOOTSTRAP_EMAILS).toEqual([]);
    expect(parseEnv({ ...base, STAFF_BOOTSTRAP_EMAILS: " Ana@X.com, b@y.com ," }).STAFF_BOOTSTRAP_EMAILS).toEqual(["ana@x.com", "b@y.com"]);
  });

  it("refuses a STAFF_JWT_SECRET equal to JWT_SECRET", () => {
    expect(() => parseEnv({ ...base, STAFF_JWT_SECRET: SECRET })).toThrow(/STAFF_JWT_SECRET: must differ/);
    expect(parseEnv({ ...base, STAFF_JWT_SECRET: "b".repeat(32) }).STAFF_JWT_SECRET).toBe("b".repeat(32));
    expect(() => parseEnv({ ...base, STAFF_JWT_SECRET: "" })).toThrow(/STAFF_JWT_SECRET/);
    expect(() => parseEnv({ ...base, STAFF_JWT_SECRET: undefined })).toThrow(/STAFF_JWT_SECRET/);
  });

  it("refuses fake Google in production and allows it elsewhere", () => {
    expect(() => parseEnv({ ...production, AUTH_GOOGLE_FAKE: "1" })).toThrow(/AUTH_GOOGLE_FAKE/);
    expect(parseEnv({ ...base, AUTH_GOOGLE_FAKE: "true" }).AUTH_GOOGLE_FAKE).toBe(true);
  });

  it("requires CORS_ORIGINS and LANDING_URL in production", () => {
    expect(() => parseEnv({ ...production, CORS_ORIGINS: "" })).toThrow(/CORS_ORIGINS: required in production/);
    expect(() => parseEnv({ ...production, LANDING_URL: undefined })).toThrow(/LANDING_URL: required in production/);
  });

  it("refuses an invalid URL", () => {
    expect(() => parseEnv({ ...base, LANDING_URL: "not a url" })).toThrow(/LANDING_URL/);
  });
});
