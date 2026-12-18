import { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@repo/database";
import * as bcrypt from "bcryptjs";
import { createTestApp, createUser, errorCode, gql, jwtFor, resetDatabase } from "../../test/helpers";
import { SocketAuthService } from "../live/socket-auth.service";
import { RealmTokens } from "./realm";

const PASSWORD = "s3cret-pass-for-tests";
const LOGIN = `mutation ($id: String!, $pw: String!) {
  login(input: { identifier: $id, password: $pw }) { token refreshToken refreshExpiresAt }
}`;
const REFRESH = `mutation ($t: String!) { staffRefreshSession(refreshToken: $t) { token refreshToken refreshExpiresAt } }`;
const LOGOUT = `mutation ($t: String!) { logout(refreshToken: $t) }`;
const TICKET = `mutation { realtimeTicket }`;
const ME = `{ me { id } }`;

describe("staff sessions (refresh per family)", () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(resetDatabase);

  async function login(admin = true) {
    const user = await createUser({ admin });
    await prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(PASSWORD, 4) } });
    const res = await gql(app, LOGIN, { id: user.username, pw: PASSWORD });
    expect(res.errors).toBeUndefined();
    return { user, ...(res.data.login as { token: string; refreshToken: string; refreshExpiresAt: string }) };
  }

  it("login opens a 12 h family; the access token works", async () => {
    const s = await login();
    const hours = (new Date(s.refreshExpiresAt).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(11.9);
    expect(hours).toBeLessThanOrEqual(12);
    expect((await gql(app, ME, {}, s.token)).data.me.id).toBe(s.user.id);
    // Only the hash is stored.
    const row = await prisma.staffRefreshToken.findFirstOrThrow();
    expect(row.hash).not.toContain(s.refreshToken);
  });

  it("rotates within the family and keeps the login's deadline", async () => {
    const s = await login();
    const r = await gql(app, REFRESH, { t: s.refreshToken });
    expect(r.errors).toBeUndefined();
    expect(r.data.staffRefreshSession.refreshToken).not.toBe(s.refreshToken);
    expect(r.data.staffRefreshSession.refreshExpiresAt).toBe(s.refreshExpiresAt);
    expect((await gql(app, ME, {}, r.data.staffRefreshSession.token)).data.me.id).toBe(s.user.id);
    const rows = await prisma.staffRefreshToken.findMany();
    expect(new Set(rows.map((x) => x.familyId)).size).toBe(1);
  });

  it("reusing a rotated token revokes the whole family", async () => {
    const s = await login();
    const next = (await gql(app, REFRESH, { t: s.refreshToken })).data.staffRefreshSession.refreshToken;
    expect(errorCode(await gql(app, REFRESH, { t: s.refreshToken }))).toBe("UNAUTHENTICATED");
    // The legitimate holder of the newest token is out too: the chain is compromised.
    expect(errorCode(await gql(app, REFRESH, { t: next }))).toBe("UNAUTHENTICATED");
  });

  it("two refreshes with the same token at once: at most one wins, the family is revoked", async () => {
    const s = await login();
    const results = await Promise.all([gql(app, REFRESH, { t: s.refreshToken }), gql(app, REFRESH, { t: s.refreshToken })]);
    expect(results.filter((r) => !r.errors).length).toBeLessThanOrEqual(1);
    expect(await prisma.staffRefreshToken.count({ where: { revokedAt: null } })).toBeLessThanOrEqual(1);
  });

  it("logout ends the family; another login (other device) survives", async () => {
    const a = await login();
    await prisma.user.update({ where: { id: a.user.id }, data: { password: await bcrypt.hash(PASSWORD, 4) } });
    const b = (await gql(app, LOGIN, { id: a.user.username, pw: PASSWORD })).data.login;
    expect((await gql(app, LOGOUT, { t: a.refreshToken })).data.logout).toBe(true);
    expect(errorCode(await gql(app, REFRESH, { t: a.refreshToken }))).toBe("UNAUTHENTICATED");
    expect((await gql(app, REFRESH, { t: b.refreshToken })).errors).toBeUndefined();
    // Unknown token: still true, reveals nothing.
    expect((await gql(app, LOGOUT, { t: "nope" })).data.logout).toBe(true);
  });

  it("an expired family cannot refresh", async () => {
    const s = await login();
    await prisma.staffRefreshToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(errorCode(await gql(app, REFRESH, { t: s.refreshToken }))).toBe("UNAUTHENTICATED");
  });

  it("deactivating a member revokes every login of theirs", async () => {
    const s = await login();
    const admin = await createUser({ admin: true });
    const res = await gql(
      app,
      `mutation ($id: String!) { setUserActive(id: $id, active: false) { id } }`,
      { id: s.user.id },
      jwtFor(app, admin),
    );
    expect(res.errors).toBeUndefined();
    expect(await prisma.staffRefreshToken.count({ where: { userId: s.user.id, revokedAt: null } })).toBe(0);
    await prisma.user.update({ where: { id: s.user.id }, data: { isActive: true } });
    expect(errorCode(await gql(app, REFRESH, { t: s.refreshToken }))).toBe("UNAUTHENTICATED");
  });

  it("access tokens last 10 minutes", async () => {
    const s = await login();
    const [, payload] = s.token.split(".");
    const { iat, exp } = JSON.parse(Buffer.from(payload!, "base64url").toString());
    expect(exp - iat).toBe(600);
  });
});

describe("realtime ticket", () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(resetDatabase);

  it("opens the socket but never the HTTP API, and lives 60 s", async () => {
    const user = await createUser({ admin: true });
    const res = await gql(app, TICKET, {}, jwtFor(app, user));
    expect(res.errors).toBeUndefined();
    const ticket = res.data.realtimeTicket as string;
    const { iat, exp, kind } = JSON.parse(Buffer.from(ticket.split(".")[1]!, "base64url").toString());
    expect(kind).toBe("realtime");
    expect(exp - iat).toBe(60);

    expect(errorCode(await gql(app, ME, {}, ticket))).toBe("UNAUTHENTICATED");
    const sockets = app.get(SocketAuthService, { strict: false });
    await expect(sockets.authenticateTicket(ticket)).resolves.toMatchObject({ id: user.id });
    // A session token is not a ticket.
    await expect(sockets.authenticateTicket(jwtFor(app, user))).rejects.toThrow();
  });

  it("is refused for a deactivated member, and needs a session to be minted", async () => {
    const user = await createUser({ admin: true });
    const ticket = app.get(RealmTokens, { strict: false }).sign("staff", "realtime", user);
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
    await expect(app.get(SocketAuthService, { strict: false }).authenticateTicket(ticket)).rejects.toThrow();
    expect(errorCode(await gql(app, TICKET))).toBe("UNAUTHENTICATED");
  });
});
