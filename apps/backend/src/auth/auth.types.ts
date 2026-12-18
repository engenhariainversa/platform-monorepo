import { Field, ObjectType, InputType } from "@nestjs/graphql";
import { UserType } from "../users/users.types";

@ObjectType()
export class AuthPayload {
  /** Access token (JWT, 10 min). The CMS keeps it in an HttpOnly cookie, never in page JS. */
  @Field()
  token!: string;

  /** Opaque refresh token; the login's family ends at `refreshExpiresAt` (12 h after login). */
  @Field()
  refreshToken!: string;

  @Field()
  refreshExpiresAt!: Date;

  @Field(() => UserType)
  user!: UserType;
}

@ObjectType()
export class SessionTokens {
  @Field()
  token!: string;

  @Field()
  refreshToken!: string;

  @Field()
  refreshExpiresAt!: Date;
}

@InputType()
export class LoginInput {
  @Field()
  identifier!: string; // email or username

  @Field()
  password!: string;
}

@InputType()
export class SetupAdminInput {
  @Field()
  firstName!: string;

  @Field()
  lastName!: string;

  @Field()
  email!: string;

  @Field()
  username!: string;

  @Field()
  password!: string;
}
