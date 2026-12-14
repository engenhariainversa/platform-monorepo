import { INestApplication } from "@nestjs/common";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, createUser, jwtFor, resetDatabase } from "../../test/helpers";

const UPLOADS = process.env.UPLOADS_DIR as string;

// 1×1 transparent PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const HTML = Buffer.from("<!doctype html><script>alert(1)</script>");

describe("uploads", () => {
  let app: INestApplication;
  let token: string;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await resetDatabase();
    mkdirSync(UPLOADS, { recursive: true });
    for (const f of readdirSync(UPLOADS)) rmSync(join(UPLOADS, f), { recursive: true });
    token = jwtFor(app, await createUser({ admin: true }));
  });

  function upload(content: Buffer, filename: string, contentType: string) {
    return request(app.getHttpServer())
      .post("/uploads")
      .set("Authorization", `Bearer ${token}`)
      .attach("file", content, { filename, contentType });
  }

  const stored = () => (existsSync(UPLOADS) ? readdirSync(UPLOADS) : []);

  it("stores a real image under the extension of its actual type", async () => {
    const res = await upload(PNG, "photo.html", "image/png");
    expect(res.status).toBe(201);
    expect(res.body.filename).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(res.body.mimetype).toBe("image/png");
    expect(stored()).toEqual([res.body.filename]);
  });

  it("refuses SVG", async () => {
    const res = await upload(SVG, "logo.svg", "image/svg+xml");
    expect(res.status).toBe(400);
    expect(stored()).toEqual([]);
  });

  it("refuses a file whose bytes are not the image type it claims", async () => {
    const res = await upload(HTML, "photo.png", "image/png");
    expect(res.status).toBe(400);
    expect(stored()).toEqual([]);
  });

  it("serves files as inert content", async () => {
    const { body } = await upload(PNG, "photo.png", "image/png");
    const res = await request(app.getHttpServer()).get(`/uploads/${body.filename}`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("image/png");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toContain("sandbox");
    expect(res.headers["content-security-policy"]).toContain("default-src 'none'");
  });

  it("serves an SVG stored before this change without running it as a page", async () => {
    writeFileSync(join(UPLOADS, "legacy.svg"), SVG);
    const res = await request(app.getHttpServer()).get("/uploads/legacy.svg");
    expect(res.headers["content-security-policy"]).toContain("sandbox");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });
});
