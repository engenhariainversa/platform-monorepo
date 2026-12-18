import { Resolver, Query, Mutation, Args } from "@nestjs/graphql";
import { UseGuards } from "@nestjs/common";
import { AuthService } from "./auth.service";
import { AuthPayload, LoginInput, SessionTokens, SetupAdminInput } from "./auth.types";
import { GqlAuthGuard } from "./auth.guard";
import { CurrentUser } from "../common/current-user.decorator";
import { UserType } from "../users/users.types";

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  @Mutation(() => AuthPayload)
  async login(@Args("input") input: LoginInput): Promise<AuthPayload> {
    const result = await this.authService.login(
      input.identifier,
      input.password,
    );
    return result as unknown as AuthPayload;
  }

  @Mutation(() => AuthPayload)
  async setupAdmin(
    @Args("input") input: SetupAdminInput,
  ): Promise<AuthPayload> {
    const result = await this.authService.setupAdmin(input);
    return result as unknown as AuthPayload;
  }

  /** Anonymous: the refresh token itself is the credential. */
  @Mutation(() => SessionTokens)
  async staffRefreshSession(@Args("refreshToken") refreshToken: string): Promise<SessionTokens> {
    return this.authService.refreshSession(refreshToken);
  }

  /** Ends the login's family. Anonymous: holding the refresh token is the proof. */
  @Mutation(() => Boolean)
  async logout(@Args("refreshToken") refreshToken: string): Promise<boolean> {
    await this.authService.logout(refreshToken);
    return true;
  }

  @Mutation(() => String)
  @UseGuards(GqlAuthGuard)
  realtimeTicket(@CurrentUser() user: UserType): string {
    return this.authService.realtimeTicket(user);
  }

  @Query(() => Boolean)
  async hasAdmin(): Promise<boolean> {
    return this.authService.hasAdmin();
  }

  @Query(() => UserType)
  @UseGuards(GqlAuthGuard)
  async me(@CurrentUser() user: UserType): Promise<UserType> {
    return user;
  }
}
