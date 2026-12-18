import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/graphql/route";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "./session";

const exp = (s: number) => `h.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + s })).toString("base64url")}.s`;

function request(cookie: string, headers: Record<string, string> = { "sec-fetch-site": "same-origin" }) {
  return new NextRequest("http://cms.test/api/graphql", {
    method: "POST",
    headers: { "content-type": "application/json", cookie, ...headers },
    body: JSON.stringify({ query: "{ me { id } }" }),
  });
}

function apiAnswers(handler: (body: { query: string; variables?: Record<string, unknown> }, auth: string | null) => unknown) {
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const auth = new Headers(init.headers).get("authorization");
    return new Response(JSON.stringify(handler(JSON.parse(String(init.body)), auth)), {
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("/api/graphql proxy", () => {
  it("refuses a cross-site request before calling the API", async () => {
    const fetchMock = apiAnswers(() => ({}));
    const res = await POST(request("", { "sec-fetch-site": "cross-site" }));
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards with the access cookie as Bearer", async () => {
    const access = exp(300);
    apiAnswers((_b, auth) => ({ data: { me: { id: auth === `Bearer ${access}` ? "u1" : null } } }));
    const res = await POST(request(`${ACCESS_COOKIE}=${access}; ${REFRESH_COOKIE}=r1`));
    expect(await res.json()).toEqual({ data: { me: { id: "u1" } } });
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("rotates an expired access first and sets the new cookies", async () => {
    const fresh = exp(600);
    const fetchMock = apiAnswers((body, auth) =>
      body.query.includes("staffRefreshSession")
        ? { data: { staffRefreshSession: { token: fresh, refreshToken: "r2", refreshExpiresAt: new Date(Date.now() + 3600_000).toISOString() } } }
        : { data: { me: { id: auth === `Bearer ${fresh}` ? "u1" : null } } },
    );
    const res = await POST(request(`${REFRESH_COOKIE}=r1-rotate-test`));
    expect(await res.json()).toEqual({ data: { me: { id: "u1" } } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${REFRESH_COOKIE}=r2`);
    expect(setCookie.toLowerCase()).toContain("httponly");
  });

  it("clears the cookies when the session ended", async () => {
    apiAnswers((body) =>
      body.query.includes("staffRefreshSession")
        ? { errors: [{ message: "Sessão encerrada", extensions: { code: "UNAUTHENTICATED" } }] }
        : { errors: [{ message: "Unauthorized", extensions: { code: "UNAUTHENTICATED" } }] },
    );
    const res = await POST(request(`${REFRESH_COOKIE}=r-revoked`));
    expect((await res.json()).errors[0].extensions.code).toBe("UNAUTHENTICATED");
    expect(res.headers.get("set-cookie")).toContain(`${REFRESH_COOKIE}=;`);
  });
});
