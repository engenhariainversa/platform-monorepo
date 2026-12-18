import { NextResponse, type NextRequest } from "next/server";
import { callApi, sameOrigin, setSessionCookies, type SessionTokens } from "../../../../lib/session";

const SETUP = `mutation ($input: SetupAdminInput!) {
  setupAdmin(input: $input) { token refreshToken refreshExpiresAt user { id } }
}`;

/** First admin of an empty database (only for STAFF_BOOTSTRAP_EMAILS in production). */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Origem recusada" }, { status: 403 });
  const input = (await req.json().catch(() => ({}))) as Record<string, string>;
  const json = await callApi(SETUP, { input });
  const tokens = json.data?.setupAdmin as SessionTokens | undefined;
  if (!tokens) return NextResponse.json({ message: json.errors?.[0]?.message ?? "Erro ao configurar" }, { status: 400 });
  const res = NextResponse.json({ ok: true });
  setSessionCookies(res, tokens);
  return res;
}
