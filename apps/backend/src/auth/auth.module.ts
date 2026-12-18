import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { AuthService } from "./auth.service";
import { AuthResolver } from "./auth.resolver";
import { JwtStrategy } from "./jwt.strategy";
import { RealmTokens } from "./realm";
import { RefreshTokensService } from "./refresh-tokens.service";
import { UsersModule } from "../users/users.module";

@Module({
  imports: [
    UsersModule,
    PassportModule.register({ defaultStrategy: "jwt" }),
    // No default secret: every sign/verify goes through RealmTokens with its population's secret.
    JwtModule.register({}),
  ],
  providers: [AuthService, AuthResolver, JwtStrategy, RealmTokens, RefreshTokensService],
  exports: [AuthService, JwtModule, RealmTokens],
})
export class AuthModule {}
