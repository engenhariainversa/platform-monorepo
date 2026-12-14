import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { ERROR_CODES } from "./error-codes";

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(path);
    return e.name.endsWith(".ts") && !e.name.endsWith(".test.ts") ? [path] : [];
  });

describe("error catalog", () => {
  it("lists every code the source throws", () => {
    const thrown = new Set<string>();
    for (const file of sourceFiles(join(__dirname, ".."))) {
      for (const match of readFileSync(file, "utf8").matchAll(/code: "([A-Z_]+)"/g)) thrown.add(match[1]!);
    }
    // INTERNAL_SERVER_ERROR is what formatSocketResult copies from Apollo; formatError masks it.
    thrown.delete("INTERNAL_SERVER_ERROR");
    expect([...thrown].filter((c) => !(ERROR_CODES as readonly string[]).includes(c))).toEqual([]);
  });
});
