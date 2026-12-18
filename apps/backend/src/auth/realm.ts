import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { env } from "../config/env";

/**
 * User populations (deploy-kit nestjs-api-baseline 1.8.0), never mixed:
 *
 * - `staff`: who operates the product (the CMS). Table `users`, signed with STAFF_JWT_SECRET,
 *   audience `staff`.
 * - `app`: who uses the product. No product login exists yet; when it does it gets its own table,
 *   JWT_SECRET and audience `app`, so a token of one population never passes the other's guard.
 *
 * Every sign and verify goes through RealmTokens: the population's secret and audience, plus the
 * requested `kind`. The JwtModule is registered without a default secret, so a stray
 * `jwt.verify(token)` elsewhere fails instead of accepting any token.
 */
export type Realm = "staff";

/** Kinds of JWT. Each guard accepts exactly one (the presenter's realtime ticket comes in EI-69). */
export type TokenKind = "session";

export type RealmConfig = { audience: string; secret: () => string; accessTtlSeconds: number };

export const REALMS: Record<Realm, RealmConfig> = {
  staff: {
    audience: "staff",
    secret: () => env.STAFF_JWT_SECRET,
    // 7 days, as before this PR: without a refresh token a shorter access would log the team out
    // all day. EI-69 brings the skill's 10 min access + 12 h refresh family.
    accessTtlSeconds: 7 * 24 * 60 * 60,
  },
};

export type RealmJwtPayload = { sub: string; email: string; kind: TokenKind; aud: Realm };

@Injectable()
export class RealmTokens {
  constructor(private readonly jwt: JwtService) {}

  sign(realm: Realm, kind: TokenKind, user: { id: string; email: string }): string {
    const cfg = REALMS[realm];
    return this.jwt.sign(
      { sub: user.id, email: user.email, kind },
      { secret: cfg.secret(), audience: cfg.audience, expiresIn: cfg.accessTtlSeconds },
    );
  }

  /** Signature of the population's secret, its audience and the requested kind, or UNAUTHENTICATED. */
  verify(realm: Realm, kind: TokenKind, token: string): RealmJwtPayload {
    const cfg = REALMS[realm];
    let payload: Partial<RealmJwtPayload>;
    try {
      payload = this.jwt.verify<Partial<RealmJwtPayload>>(token, { secret: cfg.secret(), audience: cfg.audience });
    } catch {
      throw new UnauthorizedException("Sessão inválida");
    }
    if (payload.kind !== kind || typeof payload.sub !== "string" || !payload.sub) {
      throw new UnauthorizedException("Sessão inválida");
    }
    return { sub: payload.sub, email: payload.email ?? "", kind, aud: realm };
  }
}
