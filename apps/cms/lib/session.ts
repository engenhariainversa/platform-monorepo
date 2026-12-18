import type { NextRequest, NextResponse } from "next/server";

/**
 * Staff session of the CMS (deploy-kit nestjs-api-baseline, web-session.md), adapted to a CMS whose
 * pages run in the browser: the tokens live in HttpOnly cookies that only the CMS server reads, and
 * the browser talks to the API through same-origin route handlers (`/api/graphql`, `/api/uploads`)
 * that attach the access token and rotate it when needed. The page's JS never sees a token.
 */
export const ACCESS_COOKIE = "ei_staff_access";
export const REFRESH_COOKIE = "ei_staff_refresh";
/** = REALMS.staff.accessTtlSeconds in the API. */
export const ACCESS_TTL_SECONDS = 10 * 60;

export type SessionTokens = { token: string; refreshToken: string; refreshExpiresAt: string };

/** Server-side API address: the compose network when available, else the public URL. */
export function apiBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  return (env.API_INTERNAL_URL || env.NEXT_PUBLIC_API_URL || "http://localhost:4050").replace(/\/+$/, "");
}

export function apiGraphqlUrl(env: NodeJS.ProcessEnv = process.env): string {
  return `${apiBaseUrl(env)}${env.NEXT_PUBLIC_GRAPHQL_PATH || "/graphql"}`;
}

type GqlJson = { data?: Record<string, unknown> | null; errors?: { message: string; extensions?: { code?: string } }[] };

export async function callApi(query: string, variables: Record<string, unknown>, token?: string): Promise<GqlJson> {
  const res = await fetch(apiGraphqlUrl(), {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  return (await res.json()) as GqlJson;
}

export function isUnauthenticated(json: GqlJson | null | undefined): boolean {
  return !!json?.errors?.some((e) => e.extensions?.code === "UNAUTHENTICATED");
}

const REFRESH = `mutation ($t: String!) { staffRefreshSession(refreshToken: $t) { token refreshToken refreshExpiresAt } }`;

export type Rotate = (refreshToken: string) => Promise<SessionTokens>;

const rotateWithApi: Rotate = async (refreshToken) => {
  const json = await callApi(REFRESH, { t: refreshToken });
  const tokens = json.data?.staffRefreshSession as SessionTokens | undefined;
  if (!tokens) throw new Error(isUnauthenticated(json) ? "unauthenticated" : "refresh failed");
  return tokens;
};

/**
 * Single-flight per refresh token: two tabs, or a page firing several queries at once, share one
 * rotation. Presenting the same token twice to the API is reuse, and the API would revoke the whole
 * login. The result stays 30 s for late requests carrying the old token; a failure is forgotten at once.
 */
export function createSingleFlight(rotate: Rotate, keepMs = 30_000) {
  const inFlight = new Map<string, Promise<SessionTokens>>();
  return (refreshToken: string): Promise<SessionTokens> => {
    const existing = inFlight.get(refreshToken);
    if (existing) return existing;
    const promise = rotate(refreshToken).then(
      (tokens) => {
        setTimeout(() => inFlight.delete(refreshToken), keepMs).unref?.();
        return tokens;
      },
      (error: unknown) => {
        inFlight.delete(refreshToken);
        throw error;
      },
    );
    inFlight.set(refreshToken, promise);
    return promise;
  };
}

export const rotateOnce = createSingleFlight(rotateWithApi);

/** Seconds until the JWT's `exp` (no signature check: the API verifies). NaN when unreadable. */
export function secondsLeft(jwt: string, now = Date.now()): number {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split(".")[1] ?? "", "base64url").toString()) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp - now / 1000 : NaN;
  } catch {
    return NaN;
  }
}

/** The access token to use for this request, rotating first when it is missing or about to expire. */
/** What freshAccess reads from a request: NextRequest fits, and so does a plain stub in tests. */
export type CookieSource = { cookies: { get(name: string): { value: string } | undefined } };

export async function freshAccess(
  req: CookieSource,
  rotate: (t: string) => Promise<SessionTokens> = rotateOnce,
): Promise<{ token?: string; rotated?: SessionTokens; ended?: boolean }> {
  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  if (access && secondsLeft(access) > 30) return { token: access };
  if (!refresh) return { token: access };
  try {
    const rotated = await rotate(refresh);
    return { token: rotated.token, rotated };
  } catch {
    return { ended: true };
  }
}

function cookieOptions(maxAge: number) {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge };
}

export function setSessionCookies(res: NextResponse, tokens: SessionTokens, now = Date.now()): void {
  const refreshSeconds = Math.max(0, Math.floor((new Date(tokens.refreshExpiresAt).getTime() - now) / 1000));
  res.cookies.set(ACCESS_COOKIE, tokens.token, cookieOptions(Math.min(ACCESS_TTL_SECONDS, refreshSeconds)));
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(refreshSeconds));
}

export function clearSessionCookies(res: NextResponse): void {
  res.cookies.set(ACCESS_COOKIE, "", cookieOptions(0));
  res.cookies.set(REFRESH_COOKIE, "", cookieOptions(0));
}

/**
 * CSRF guard of the cookie-authenticated routes: the request must come from a page of this host.
 * `Sec-Fetch-Site` when the browser sends it (all current ones), else `Origin` against the host.
 * SameSite=Lax already keeps the cookies off cross-site POSTs; this refuses them before anything runs.
 */
export function sameOrigin(req: Pick<NextRequest, "headers">): boolean {
  const site = req.headers.get("sec-fetch-site");
  // Set by the browser, not by page JS. Does not depend on how the proxy forwards Host.
  if (site) return site === "same-origin";
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
