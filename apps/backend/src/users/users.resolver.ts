import { Resolver, Query, Mutation, Args } from "@nestjs/graphql";
import { UseGuards } from "@nestjs/common";
import { UsersService, type Actor } from "./users.service";
import { UserType, CreateUserInput, UpdateUserInput } from "./users.types";
import { GqlAuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../common/current-user.decorator";
import { Resource } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";

@Resolver(() => UserType)
@UseGuards(GqlAuthGuard, RolesGuard)
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => [UserType])
  @Resource("users", "read")
  async users(): Promise<UserType[]> {
    return this.usersService.findAll() as unknown as UserType[];
  }

  @Query(() => UserType, { nullable: true })
  @Resource("users", "read")
  async user(@Args("id") id: string): Promise<UserType | null> {
    return this.usersService.findById(id) as unknown as UserType | null;
  }

  @Mutation(() => UserType)
  @Resource("users", "create")
  async createUser(
    @Args("input") input: CreateUserInput,
    @CurrentUser() actor: Actor,
  ): Promise<UserType> {
    await this.usersService.assertMayManage(actor, { roleName: input.roleName });
    return this.usersService.create(input) as unknown as UserType;
  }

  @Mutation(() => UserType)
  @Resource("users", "update")
  async updateUser(
    @Args("id") id: string,
    @Args("input") input: UpdateUserInput,
    @CurrentUser() actor: Actor,
  ): Promise<UserType> {
    await this.usersService.assertMayManage(actor, { targetId: id, roleName: input.roleName });
    return this.usersService.update(id, input) as unknown as UserType;
  }

  @Mutation(() => UserType)
  @Resource("users", "update")
  async updateUserRole(
    @Args("id") id: string,
    @Args("roleName") roleName: string,
    @CurrentUser() actor: Actor,
  ): Promise<UserType> {
    await this.usersService.assertMayManage(actor, { targetId: id, roleName });
    return this.usersService.updateRole(id, roleName) as unknown as UserType;
  }

  @Mutation(() => Boolean)
  @Resource("users", "delete")
  async deleteUser(@Args("id") id: string, @CurrentUser() actor: Actor): Promise<boolean> {
    await this.usersService.assertMayManage(actor, { targetId: id });
    await this.usersService.delete(actor, id);
    return true;
  }

  @Mutation(() => UserType)
  @Resource("users", "update")
  async setUserActive(
    @Args("id") id: string,
    @Args("active") active: boolean,
    @CurrentUser() actor: Actor,
  ): Promise<UserType> {
    await this.usersService.assertMayManage(actor, { targetId: id });
    return this.usersService.setActive(actor, id, active) as unknown as UserType;
  }
}
