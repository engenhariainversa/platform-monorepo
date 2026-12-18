import { Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { prisma } from "@repo/database";
import { createHash, randomBytes, randomUUID } from "crypto";
import { REALMS } from "./realm";

const sha256 = (token: string) => createHash("sha256").update(token).digest("hex");
const SESSION_GONE = "Sessão encerrada";

export type IssuedRefresh = { refreshToken: string; userId: string; expiresAt: Date };

/**
 * Opaque refresh tokens with rotation per family (deploy-kit nestjs-api-baseline, "Refresh com
 * rotação por família"). Only the hash is stored.
 *
 *   unknown ...................................► UNAUTHENTICATED
 *   revoked (REUSE) ...........................► revoke the family + UNAUTHENTICATED
 *   expired ...................................► UNAUTHENTICATED
 *   revoke it (revokedAt: null) ── 0 rows (race = reuse) ► revoke the family + UNAUTHENTICATED
 *                               └─ 1 row ......► new token in the SAME family, same deadline
 *
 * Two tabs refreshing with the same token look like reuse to the API: the CMS shares one rotation
 * per token (single-flight, apps/cms/lib/session.ts).
 */
@Injectable()
export class RefreshTokensService {
  private readonly logger = new Logger("StaffSessions");

  /** Opens a family (one login). The deadline is fixed here. */
  open(userId: string): Promise<IssuedRefresh> {
    const expiresAt = new Date(Date.now() + REALMS.staff.refreshTtlSeconds * 1000);
    return this.issue(userId, randomUUID(), expiresAt);
  }

  async rotate(refreshToken: string): Promise<IssuedRefresh> {
    const row = await prisma.staffRefreshToken.findUnique({ where: { hash: sha256(refreshToken) } });
    if (!row) throw new UnauthorizedException(SESSION_GONE);
    if (row.revokedAt) {
      await this.revokeFamily(row.familyId);
      this.logger.warn(`refresh token reused: family ${row.familyId} of user ${row.userId} revoked`);
      throw new UnauthorizedException(SESSION_GONE);
    }
    if (row.expiresAt.getTime() <= Date.now()) throw new UnauthorizedException(SESSION_GONE);
    const { count } = await prisma.staffRefreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) {
      await this.revokeFamily(row.familyId);
      this.logger.warn(`refresh token raced: family ${row.familyId} of user ${row.userId} revoked`);
      throw new UnauthorizedException(SESSION_GONE);
    }
    return this.issue(row.userId, row.familyId, row.expiresAt);
  }

  /** Logout: the family of this token, not only the token. Unknown token: nothing to do. */
  async revokeFamilyOf(refreshToken: string): Promise<void> {
    const row = await prisma.staffRefreshToken.findUnique({ where: { hash: sha256(refreshToken) } });
    if (row) await this.revokeFamily(row.familyId);
  }

  async revokeFamily(familyId: string): Promise<void> {
    await prisma.staffRefreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** Every session of a member (deactivation). */
  async revokeAllOfUser(userId: string): Promise<void> {
    await prisma.staffRefreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  private async issue(userId: string, familyId: string, expiresAt: Date): Promise<IssuedRefresh> {
    const refreshToken = randomBytes(32).toString("base64url");
    await prisma.staffRefreshToken.create({ data: { userId, familyId, hash: sha256(refreshToken), expiresAt } });
    return { refreshToken, userId, expiresAt };
  }
}
