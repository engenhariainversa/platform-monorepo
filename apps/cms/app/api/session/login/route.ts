import { NextResponse, type NextRequest } from "next/server";
import { callApi, sameOrigin, setSessionCookies, type SessionTokens } from "../../../../lib/session";

const LOGIN = `mutation ($input: LoginInput!) {
  login(input: $input) { token refreshToken refreshExpiresAt user { id } }
}`;

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Origem recusada" }, { status: 403 });
  const { identifier, password } = (await req.json().catch(() => ({}))) as { identifier?: string; password?: string };
  const json = await callApi(LOGIN, { input: { identifier: identifier ?? "", password: password ?? "" } });
  const tokens = json.data?.login as SessionTokens | undefined;
  if (!tokens) return NextResponse.json({ message: json.errors?.[0]?.message ?? "Credenciais inválidas" }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  setSessionCookies(res, tokens);
  return res;
}
