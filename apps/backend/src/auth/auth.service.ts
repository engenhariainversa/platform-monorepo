import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { env } from "../config/env";
import { UsersService } from "../users/users.service";
import type { AuthenticatedUser } from "./auth-kind";
import { RealmTokens } from "./realm";
import { RefreshTokensService } from "./refresh-tokens.service";

const BAD_CREDENTIALS = "Credenciais inválidas";

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly tokens: RealmTokens,
    private readonly refreshTokens: RefreshTokensService,
  ) {}

  /** Access + a new refresh family (one login). */
  private async startSession(user: { id: string; email: string }) {
    const refresh = await this.refreshTokens.open(user.id);
    return {
      token: this.tokens.sign("staff", "session", user),
      refreshToken: refresh.refreshToken,
      refreshExpiresAt: refresh.expiresAt,
    };
  }

  /** Rotates the refresh token; a deactivated member's session ends here too. */
  async refreshSession(refreshToken: string) {
    const refresh = await this.refreshTokens.rotate(refreshToken);
    const user = await this.activeUserById(refresh.userId);
    if (!user) {
      await this.refreshTokens.revokeAllOfUser(refresh.userId);
      throw new UnauthorizedException("Sessão encerrada");
    }
    return { token: this.tokens.sign("staff", "session", user), refreshToken: refresh.refreshToken, refreshExpiresAt: refresh.expiresAt };
  }

  logout(refreshToken: string): Promise<void> {
    return this.refreshTokens.revokeFamilyOf(refreshToken);
  }

  /** 60 s ticket for the live socket (`kind: realtime`): the page's JS never sees the session. */
  realtimeTicket(user: { id: string; email: string }): string {
    return this.tokens.sign("staff", "realtime", user);
  }

  async login(identifier: string, password: string) {
    const user = await this.usersService.findByEmailOrUsername(identifier);
    // Same message for an unknown, wrong or deactivated account: the form does not tell which.
    if (!user || !user.isActive) throw new UnauthorizedException(BAD_CREDENTIALS);
    const isValid = await this.usersService.validatePassword(password, user.password);
    if (!isValid) throw new UnauthorizedException(BAD_CREDENTIALS);
    return { ...(await this.startSession(user)), user };
  }

  /**
   * First admin of an empty database. Only for an email in STAFF_BOOTSTRAP_EMAILS (any email in
   * development when the list is empty) and only while no admin exists.
   */
  async setupAdmin(input: { firstName: string; lastName: string; email: string; username: string; password: string }) {
    if (!mayBootstrap(input.email)) {
      throw new ForbiddenException("Este e-mail não pode criar o primeiro administrador");
    }
    if ((await this.usersService.countAdmins()) > 0) {
      throw new UnauthorizedException("Admin já foi configurado. Use o login.");
    }
    const user = await this.usersService.create({ ...input, roleName: "ADMIN" });
    return { ...(await this.startSession(user)), user };
  }

  async hasAdmin(): Promise<boolean> {
    return (await this.usersService.countAdmins()) > 0;
  }

  /** The member behind a session, or null when gone or deactivated. */
  async activeUserById(userId: string): Promise<AuthenticatedUser | null> {
    const user = await this.usersService.findById(userId);
    return user && user.isActive ? user : null;
  }
}

export function mayBootstrap(email: string, list = env.STAFF_BOOTSTRAP_EMAILS, nodeEnv = env.NODE_ENV): boolean {
  if (list.length === 0) return nodeEnv !== "production";
  return list.includes(email.trim().toLowerCase());
}
