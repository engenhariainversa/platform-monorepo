import { afterEach, describe, expect, it, vi } from "vitest";
import { resetLastGood, withLastGood } from "./last-good";

describe("withLastGood", () => {
  afterEach(() => {
    resetLastGood();
    vi.restoreAllMocks();
  });

  it("returns the fallback when the first call fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await withLastGood("k", () => Promise.reject(new Error("down")), "fallback")).toBe("fallback");
  });

  it("serves the last good answer when a later call fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await withLastGood("k", async () => "v1", "fallback")).toBe("v1");
    expect(await withLastGood("k", () => Promise.reject(new Error("down")), "fallback")).toBe("v1");
    expect(await withLastGood("k", async () => "v2", "fallback")).toBe("v2");
    expect(await withLastGood("other", () => Promise.reject(new Error("down")), "fallback")).toBe("fallback");
  });
});
