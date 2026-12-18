import { NextResponse, type NextRequest } from "next/server";
import { REFRESH_COOKIE, callApi, clearSessionCookies, sameOrigin } from "../../../../lib/session";

/** Ends this login (its refresh family) in the API and clears the cookies. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Origem recusada" }, { status: 403 });
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  if (refresh) {
    await callApi(`mutation ($t: String!) { logout(refreshToken: $t) }`, { t: refresh }).catch(() => undefined);
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookies(res);
  return res;
}
