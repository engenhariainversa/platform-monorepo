import { defineConfig } from "vitest/config";

/**
 * Checks the HTML a running landing serves (the bytes a crawler gets), without JavaScript.
 * The pages render per request, so there is no prerendered file to read: start the built app
 * first and point RENDERED_BASE_URL at it (CI does it in the `builds` job).
 */
export default defineConfig({
  test: { include: ["rendered/**/*.test.ts"], environment: "node" },
});
