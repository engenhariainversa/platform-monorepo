import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it.each([
    ["/dashboard/users", "/dashboard/users"],
    ["/dashboard?tab=1#x", "/dashboard?tab=1#x"],
    ["/a/../dashboard", "/dashboard"],
  ])("keeps the site path %s", (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });

  it.each([null, "", "dashboard", "//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "/.//evil.com"])(
    "refuses %s",
    (input) => {
      expect(safeNext(input as string | null)).toBe("/dashboard");
    },
  );
});
