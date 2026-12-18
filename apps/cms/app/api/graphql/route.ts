import { NextResponse, type NextRequest } from "next/server";
import { apiGraphqlUrl, clearSessionCookies, freshAccess, sameOrigin, setSessionCookies } from "../../../lib/session";

export const dynamic = "force-dynamic";

/**
 * Same-origin GraphQL proxy of the CMS: attaches the staff access token from its HttpOnly cookie,
 * rotating it first when missing or about to expire. When the session ended (refresh revoked,
 * expired or the member deactivated) the cookies are cleared and the API's UNAUTHENTICATED goes
 * back to the page, which sends the user to /login.
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ errors: [{ message: "Origem recusada", extensions: { code: "FORBIDDEN" } }] }, { status: 403 });
  const session = await freshAccess(req);
  const api = await fetch(apiGraphqlUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(session.token ? { authorization: `Bearer ${session.token}` } : {}),
      ...(req.headers.get("x-request-id") ? { "x-request-id": req.headers.get("x-request-id")! } : {}),
    },
    body: await req.text(),
    cache: "no-store",
  });
  const res = new NextResponse(api.body, {
    status: api.status,
    headers: { "content-type": api.headers.get("content-type") ?? "application/json", "cache-control": "no-store" },
  });
  if (session.rotated) setSessionCookies(res, session.rotated);
  if (session.ended) clearSessionCookies(res);
  return res;
}
