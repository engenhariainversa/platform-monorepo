import { describe, expect, it } from "vitest";
import { jwtSecret } from "./jwt-secret";

describe("jwtSecret", () => {
  it("uses JWT_SECRET when set", () => {
    expect(jwtSecret({ JWT_SECRET: "s3cret", NODE_ENV: "production" })).toBe("s3cret");
  });

  it("refuses to start in production without JWT_SECRET", () => {
    expect(() => jwtSecret({ NODE_ENV: "production" })).toThrow(/JWT_SECRET/);
    expect(() => jwtSecret({ NODE_ENV: "production", JWT_SECRET: "" })).toThrow(/JWT_SECRET/);
  });

  it("falls back to a development secret outside production", () => {
    expect(jwtSecret({ NODE_ENV: "development" })).toMatch(/dev/);
    expect(jwtSecret({})).toMatch(/dev/);
  });
});
