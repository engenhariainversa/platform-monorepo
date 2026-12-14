import { readdirSync } from "fs";
import { join, relative } from "path";
import { Test, type TestingModule } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "./app.module";

/** Every feature `*.module.ts` in src/, except the AppModule itself. */
const moduleFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return moduleFiles(path);
    return e.name.endsWith(".module.ts") && path !== join(__dirname, "app.module.ts") ? [path] : [];
  });

/**
 * DI smoke: compiles the whole AppModule without touching the database (Prisma connects on the
 * first query). Catches a missing provider before the container dies in the deploy.
 */
describe("AppModule", () => {
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  });
  afterAll(() => moduleRef.close());

  it("resolves every provider", () => {
    expect(moduleRef).toBeDefined();
  });

  // A module nobody imports compiles in its own test and does not exist in production.
  it("has every feature module in its graph", async () => {
    const loaded = await Promise.all(moduleFiles(__dirname).map(async (file) => [file, await import(file)] as const));
    const missing = loaded.flatMap(([file, exports]) =>
      Object.entries(exports as Record<string, unknown>)
        .filter(([name]) => name.endsWith("Module"))
        .filter(([, cls]) => {
          try {
            moduleRef.select(cls as never);
            return false;
          } catch {
            return true;
          }
        })
        .map(([name]) => `${name} (${relative(__dirname, file)})`),
    );
    expect(missing).toEqual([]);
  });
});
