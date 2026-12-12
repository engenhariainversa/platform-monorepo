import { Resolver, Query, Mutation, Args } from "@nestjs/graphql";
import { UseGuards } from "@nestjs/common";
import { RolesService } from "./roles.service";
import { RoleType, CreateRoleInput, UpdateRoleInput } from "./roles.types";
import { GqlAuthGuard } from "../auth/auth.guard";
import { Resource, Roles } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";

// Changing roles is admin only, like permissions: a role is what a permission
// is granted to. Listing them follows users:read (the users page picks a role).
@Resolver()
@UseGuards(GqlAuthGuard, RolesGuard)
export class RolesResolver {
  constructor(private rolesService: RolesService) {}

  @Query(() => [RoleType])
  @Resource("users", "read")
  async roles() {
    return this.rolesService.getRoles();
  }

  @Mutation(() => RoleType)
  @Roles("ADMIN")
  async createRole(@Args("input") input: CreateRoleInput) {
    return this.rolesService.createRole(input);
  }

  @Mutation(() => RoleType)
  @Roles("ADMIN")
  async updateRole(
    @Args("id") id: string,
    @Args("input") input: UpdateRoleInput,
  ) {
    return this.rolesService.updateRole(id, input);
  }

  @Mutation(() => Boolean)
  @Roles("ADMIN")
  async deleteRole(@Args("id") id: string) {
    return this.rolesService.deleteRole(id);
  }
}
