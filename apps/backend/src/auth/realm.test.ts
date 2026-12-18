import { INestApplication } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@repo/database";
import { createTestApp, createUser, errorCode, gql, jwtFor, resetDatabase } from "../../test/helpers";
import { ApiKeysService } from "../api-keys/api-keys.service";
import { SocketAuthService } from "../live/socket-auth.service";
import { PresenterLinksService } from "../presenter-links/presenter-links.service";
import { UsersService } from "../users/users.service";
import { mayBootstrap } from "./auth.service";

const ME = `{ me { id isActive } }`;
const KEYS = `{ presentations { id } }`;
const STAFF_SECRET = process.env.STAFF_JWT_SECRET!;
const APP_SECRET = process.env.JWT_SECRET!;

describe("staff realm tokens", () => {
  let app: INestApplication;
  let jwt: JwtService;
  beforeAll(async () => {
    app = await createTestApp();
    jwt = app.get(JwtService, { strict: false });
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(resetDatabase);

  it("accepts a staff session token", async () => {
    const user = await createUser({ admin: true });
    const res = await gql(app, ME, {}, jwtFor(app, user));
    expect(res.errors).toBeUndefined();
    expect(res.data.me).toEqual({ id: user.id, isActive: true });
  });

  it.each([
    ["signed with the app secret", () => ({ kind: "session" }), { secret: APP_SECRET, audience: "staff" }],
    ["with the app audience", () => ({ kind: "session" }), { secret: STAFF_SECRET, audience: "app" }],
    ["without an audience (the format before this change)", () => ({ kind: "session" }), { secret: STAFF_SECRET }],
    ["of another kind", () => ({ kind: "realtime" }), { secret: STAFF_SECRET, audience: "staff" }],
    ["without a kind", () => ({}), { secret: STAFF_SECRET, audience: "staff" }],
    ["expired", () => ({ kind: "session" }), { secret: STAFF_SECRET, audience: "staff", expiresIn: -10 }],
  ])("refuses a token %s", async (_label, claims, options) => {
    const user = await createUser({ admin: true });
    const token = jwt.sign({ sub: user.id, email: user.email, ...claims() }, options);
    const res = await gql(app, ME, {}, token);
    expect(errorCode(res)).toBe("UNAUTHENTICATED");
  });

  it("refuses the same token on the live socket", async () => {
    const user = await createUser({ admin: true });
    const sockets = app.get(SocketAuthService, { strict: false });
    const appToken = jwt.sign({ sub: user.id, email: user.email, kind: "session" }, { secret: APP_SECRET, audience: "staff" });
    await expect(sockets.authenticate(`Bearer ${appToken}`)).rejects.toThrow();
    await expect(sockets.authenticate(`Bearer ${jwtFor(app, user)}`)).resolves.toMatchObject({ id: user.id });
  });
});

describe("deactivated members", () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(resetDatabase);

  it("lose their session, socket, API keys and presenter links on the next request", async () => {
    const user = await createUser({ admin: true });
    await createUser({ admin: true }); // another admin, so this one may be deactivated
    const session = jwtFor(app, user);
    const { token: key } = await app.get(ApiKeysService, { strict: false }).create(user.id, "k", "ONE_HOUR");
    const deck = await prisma.presentation.create({ data: { slug: "d", title: "D", createdById: user.id } });
    const { token: link } = await app.get(PresenterLinksService, { strict: false }).create(deck.id, user.id, "l", "TWO_HOURS");
    const links = app.get(PresenterLinksService, { strict: false });
    const sockets = app.get(SocketAuthService, { strict: false });

    expect((await gql(app, KEYS, {}, key)).errors).toBeUndefined();
    await expect(links.authenticate(link)).resolves.toMatchObject({ id: user.id });

    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });

    expect(errorCode(await gql(app, ME, {}, session))).toBe("UNAUTHENTICATED");
    expect(errorCode(await gql(app, KEYS, {}, key))).toBe("UNAUTHENTICATED");
    await expect(links.authenticate(link)).rejects.toThrow();
    await expect(sockets.authenticate(`Bearer ${session}`)).rejects.toThrow();
  });

  it("cannot log in", async () => {
    const user = await createUser({ admin: true });
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false, password: await bcryptHash("s3cret-pass") } });
    const res = await gql(app, `mutation { login(input: { identifier: "${user.email}", password: "s3cret-pass" }) { token } }`);
    expect(errorCode(res)).toBe("UNAUTHENTICATED");
  });
});

describe("admin rules", () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(resetDatabase);

  const SET_ACTIVE = `mutation ($id: String!, $active: Boolean!) { setUserActive(id: $id, active: $active) { id isActive } }`;
  const SET_ROLE = `mutation ($id: String!, $role: String!) { updateUserRole(id: $id, roleName: $role) { id } }`;
  const DELETE = `mutation ($id: String!) { deleteUser(id: $id) }`;

  it("nobody deactivates, deletes or changes the role of themselves", async () => {
    const me = await createUser({ admin: true });
    await createUser({ admin: true });
    await createUser({ roleName: "MANAGER" });
    const token = jwtFor(app, me);
    expect(errorCode(await gql(app, SET_ACTIVE, { id: me.id, active: false }, token))).toBe("FORBIDDEN");
    expect(errorCode(await gql(app, SET_ROLE, { id: me.id, role: "MANAGER" }, token))).toBe("FORBIDDEN");
    expect(errorCode(await gql(app, DELETE, { id: me.id }, token))).toBe("FORBIDDEN");
    expect(await prisma.user.findUnique({ where: { id: me.id }, include: { role: true } })).toMatchObject({
      isActive: true,
      role: { name: "ADMIN" },
    });
  });

  it("keeps the last active admin, even against a direct service call", async () => {
    const only = await createUser({ admin: true });
    await createUser({ roleName: "MANAGER" }); // the role exists, so only the last-admin rule refuses
    const users = app.get(UsersService, { strict: false });
    const someoneElse = { id: "another-admin", role: { isAdmin: true } };
    await expect(users.setActive(someoneElse, only.id, false)).rejects.toThrow(/último administrador/);
    await expect(users.updateRole(only.id, "MANAGER")).rejects.toThrow(/último administrador/);
    await expect(users.delete(someoneElse, only.id)).rejects.toThrow(/último administrador/);
  });

  it("lets an admin deactivate and reactivate another admin while one stays active", async () => {
    const actor = await createUser({ admin: true });
    const other = await createUser({ admin: true });
    const token = jwtFor(app, actor);
    const off = await gql(app, SET_ACTIVE, { id: other.id, active: false }, token);
    expect(off.errors).toBeUndefined();
    expect(off.data.setUserActive).toEqual({ id: other.id, isActive: false });
    const on = await gql(app, SET_ACTIVE, { id: other.id, active: true }, token);
    expect(on.data.setUserActive.isActive).toBe(true);
  });

  it("two admins demoting each other at once: one stays admin", async () => {
    const a = await createUser({ admin: true });
    const b = await createUser({ admin: true });
    await createUser({ roleName: "MANAGER" });
    await Promise.all([
      gql(app, SET_ROLE, { id: b.id, role: "MANAGER" }, jwtFor(app, a)),
      gql(app, SET_ROLE, { id: a.id, role: "MANAGER" }, jwtFor(app, b)),
    ]);
    expect(await prisma.user.count({ where: { isActive: true, role: { isAdmin: true } } })).toBeGreaterThanOrEqual(1);
  });

  it("a manager with users:update cannot deactivate an admin", async () => {
    await createUser({ admin: true });
    const admin = await createUser({ admin: true });
    const manager = await createUser({ roleName: "MANAGER" });
    await prisma.permission.create({ data: { resource: "users", action: "update", roleId: manager.roleId } });
    const res = await gql(app, SET_ACTIVE, { id: admin.id, active: false }, jwtFor(app, manager));
    expect(errorCode(res)).toBe("FORBIDDEN");
  });
});

describe("mayBootstrap", () => {
  it("only lets the listed emails create the first admin", () => {
    expect(mayBootstrap("Ana@X.com", ["ana@x.com"], "production")).toBe(true);
    expect(mayBootstrap("bob@x.com", ["ana@x.com"], "production")).toBe(false);
    expect(mayBootstrap("bob@x.com", ["ana@x.com"], "development")).toBe(false);
  });

  it("with an empty list: refused in production, open in development", () => {
    expect(mayBootstrap("ana@x.com", [], "production")).toBe(false);
    expect(mayBootstrap("ana@x.com", [], "development")).toBe(true);
  });
});

async function bcryptHash(password: string): Promise<string> {
  const bcrypt = await import("bcryptjs");
  return bcrypt.hash(password, 4);
}
