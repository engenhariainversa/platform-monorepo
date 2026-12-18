import { NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearSessionCookies,
  createSingleFlight,
  freshAccess,
  sameOrigin,
  secondsLeft,
  setSessionCookies,
  type SessionTokens,
} from "./session";

const jwtWithExp = (exp: number) =>
  `h.${Buffer.from(JSON.stringify({ exp })).toString("base64url")}.s`;
const tokens = (n: number): SessionTokens => ({
  token: jwtWithExp(Math.floor(Date.now() / 1000) + 600),
  refreshToken: `r${n}`,
  refreshExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
});
const cookies = (values: Record<string, string>) => ({
  cookies: { get: (name: string) => (name in values ? { name, value: values[name]! } : undefined) },
});

describe("createSingleFlight", () => {
  it("shares one rotation among concurrent callers with the same token", async () => {
    const rotate = vi.fn(async (t: string) => tokens(Number(t.slice(1)) + 1));
    const once = createSingleFlight(rotate);
    const results = await Promise.all([once("r1"), once("r1"), once("r1")]);
    expect(rotate).toHaveBeenCalledTimes(1);
    expect(new Set(results.map((r) => r.refreshToken))).toEqual(new Set(["r2"]));
    // A late request with the old token gets the same result, not a second rotation (= reuse).
    await once("r1");
    expect(rotate).toHaveBeenCalledTimes(1);
  });

  it("forgets a failure at once", async () => {
    const rotate = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(tokens(2));
    const once = createSingleFlight(rotate);
    await expect(once("r1")).rejects.toThrow("down");
    await expect(once("r1")).resolves.toMatchObject({ refreshToken: "r2" });
  });
});

describe("freshAccess", () => {
  const now = Math.floor(Date.now() / 1000);

  it("uses a valid access token as is", async () => {
    const rotate = vi.fn();
    const access = jwtWithExp(now + 300);
    expect(await freshAccess(cookies({ [ACCESS_COOKIE]: access, [REFRESH_COOKIE]: "r1" }), rotate)).toEqual({ token: access });
    expect(rotate).not.toHaveBeenCalled();
  });

  it("rotates when the access token is missing or about to expire", async () => {
    const rotate = vi.fn(async () => tokens(2));
    expect((await freshAccess(cookies({ [REFRESH_COOKIE]: "r1" }), rotate)).rotated?.refreshToken).toBe("r2");
    expect((await freshAccess(cookies({ [ACCESS_COOKIE]: jwtWithExp(now + 10), [REFRESH_COOKIE]: "r1" }), rotate)).rotated).toBeTruthy();
    expect(rotate).toHaveBeenCalledTimes(2);
  });

  it("reports an ended session when the rotation is refused", async () => {
    const rotate = vi.fn().mockRejectedValue(new Error("unauthenticated"));
    expect(await freshAccess(cookies({ [REFRESH_COOKIE]: "r1" }), rotate)).toEqual({ ended: true });
  });

  it("is anonymous without cookies", async () => {
    expect(await freshAccess(cookies({}), vi.fn())).toEqual({ token: undefined });
  });
});

describe("secondsLeft", () => {
  it("reads exp, NaN for garbage", () => {
    expect(Math.round(secondsLeft(jwtWithExp(1000), 900_000))).toBe(100);
    expect(secondsLeft("garbage")).toBeNaN();
  });
});

describe("session cookies", () => {
  it("are HttpOnly, Lax, path /, with the token lifetimes", () => {
    const res = NextResponse.json({});
    setSessionCookies(res, tokens(1));
    const access = res.cookies.get(ACCESS_COOKIE)!;
    const refresh = res.cookies.get(REFRESH_COOKIE)!;
    expect(access).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });
    expect(refresh).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect(refresh.maxAge).toBeGreaterThan(3590);
    expect(refresh.maxAge).toBeLessThanOrEqual(3600);
    clearSessionCookies(res);
    expect(res.cookies.get(ACCESS_COOKIE)).toMatchObject({ value: "", maxAge: 0 });
  });
});

describe("sameOrigin", () => {
  const headers = (h: Record<string, string>) => ({ headers: new Headers(h) });
  it("trusts Sec-Fetch-Site when the browser sends it", () => {
    expect(sameOrigin(headers({ "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(sameOrigin(headers({ "sec-fetch-site": "cross-site", origin: "https://cms.x", host: "cms.x" }))).toBe(false);
    expect(sameOrigin(headers({ "sec-fetch-site": "same-site" }))).toBe(false);
  });
  it("else compares Origin with the host", () => {
    expect(sameOrigin(headers({ origin: "https://cms.x", host: "cms.x" }))).toBe(true);
    expect(sameOrigin(headers({ origin: "https://evil.x", host: "cms.x" }))).toBe(false);
    expect(sameOrigin(headers({ host: "cms.x" }))).toBe(false);
  });
});
