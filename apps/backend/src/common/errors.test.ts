import { INestApplication } from "@nestjs/common";
import { prisma } from "@repo/database";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp, createUser, jwtFor, resetDatabase } from "../../test/helpers";
import { formatGraphQLError } from "./errors";
import { requestIdOf } from "./request-context";

describe("formatGraphQLError", () => {
  it("keeps the message and code of a catalog code, without stacktrace or originalError", () => {
    const out = formatGraphQLError({
      message: "Slug em uso",
      extensions: { code: "SLUG_TAKEN", stacktrace: ["at x"], originalError: { message: "x" } },
    });
    expect(out).toEqual({ message: "Slug em uso", path: undefined, extensions: { code: "SLUG_TAKEN" } });
  });

  it("maps a 4xx HttpException that Apollo left as INTERNAL_SERVER_ERROR to its code", () => {
    const out = formatGraphQLError({
      message: "Role não encontrada",
      extensions: { code: "INTERNAL_SERVER_ERROR", originalError: { statusCode: 404, message: "Role não encontrada" } },
    });
    expect(out.message).toBe("Role não encontrada");
    expect(out.extensions).toEqual({ code: "NOT_FOUND" });
  });

  it("masks an unexpected error as UNKNOWN", () => {
    const out = formatGraphQLError({
      message: "Invalid `prisma.user.findMany()` invocation: SELECT ...",
      extensions: { code: "INTERNAL_SERVER_ERROR" },
    });
    expect(out.message).toBe("UNKNOWN");
    expect(out.extensions?.code).toBe("UNKNOWN");
  });

  it("masks a code outside the catalog", () => {
    expect(formatGraphQLError({ message: "x", extensions: { code: "SOMETHING_NEW" } }).extensions?.code).toBe(
      "UNKNOWN",
    );
  });
});

describe("requestIdOf", () => {
  it("reuses a well-formed id and replaces anything else", () => {
    expect(requestIdOf("abc-123")).toBe("abc-123");
    expect(requestIdOf("<script>")).not.toBe("<script>");
    expect(requestIdOf(undefined)).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("errors over HTTP", () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(resetDatabase);
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const post = (query: string, token?: string) => {
    const req = request(app.getHttpServer()).post("/graphql").set("x-request-id", "req-test-1");
    if (token) req.set("Authorization", `Bearer ${token}`);
    return req.send({ query });
  };

  it("masks a database failure, returning the request id it logs", async () => {
    vi.spyOn(prisma.episode, "findMany").mockRejectedValue(
      new Error('Invalid `prisma.episode.findMany()` invocation: relation "secret_table" does not exist'),
    );
    const res = await post("{ episodes { id } }");
    expect(res.headers["x-request-id"]).toBe("req-test-1");
    expect(res.body.errors[0]).toMatchObject({ message: "UNKNOWN", extensions: { code: "UNKNOWN", requestId: "req-test-1" } });
    expect(JSON.stringify(res.body)).not.toContain("secret_table");
  });

  it("keeps an expected 404 with its message and NOT_FOUND", async () => {
    const admin = await createUser();
    const res = await post(`mutation { updateUserRole(id: "${admin.id}", roleName: "NOPE") { id } }`, jwtFor(app, admin));
    expect(res.body.errors[0].message).toBe('Role "NOPE" não encontrada');
    expect(res.body.errors[0].extensions).toEqual({ code: "NOT_FOUND" });
  });

  it("keeps UNAUTHENTICATED for anonymous calls to protected operations", async () => {
    const res = await post(`mutation { deleteRole(id: "x") }`);
    expect(res.body.errors[0].extensions.code).toBe("UNAUTHENTICATED");
  });
});
