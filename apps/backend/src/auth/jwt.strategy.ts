import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import type { Request } from "express";
import { Strategy } from "passport-custom";
import { AuthService } from "./auth.service";
import type { AuthenticatedUser } from "./auth-kind";
import { RealmTokens } from "./realm";

/**
 * Staff session: Bearer JWT with the staff secret, audience `staff` and kind `session`. The member
 * is read again from the database on every request, so deactivating someone or changing their role
 * applies on the next request, not when the token expires.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor(
    private readonly authService: AuthService,
    private readonly tokens: RealmTokens,
  ) {
    super();
  }

  /** No Bearer: null ("not mine"), so an optional guard serves the request as anonymous. */
  async validate(req: Request & { socketSession?: { staffUserId?: string } }): Promise<AuthenticatedUser | null> {
    const token = /^Bearer\s+(\S+)$/i.exec(req.headers?.authorization ?? "")?.[1];
    if (!token) {
      // A live socket opened with a realtime ticket (set server-side in SocketAuthService.onConnect).
      const staffUserId = req.socketSession?.staffUserId;
      if (!staffUserId) return null;
      const user = await this.authService.activeUserById(staffUserId);
      if (!user) throw new UnauthorizedException("Sessão inválida");
      return user;
    }
    const payload = this.tokens.verify("staff", "session", token);
    const user = await this.authService.activeUserById(payload.sub);
    if (!user) throw new UnauthorizedException("Sessão inválida");
    return user;
  }
}
