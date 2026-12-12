import { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@repo/database";
import { createTestApp, createUser, errorCode, gql, jwtFor, resetDatabase } from "../../test/helpers";

const ROLES = `{ roles { name } }`;
const CREATE = `mutation { createRole(input: { name: "editor", label: "Editor" }) { name } }`;
const UPDATE = `mutation ($id: String!) { updateRole(id: $id, input: { label: "X" }) { label } }`;
const DELETE = `mutation ($id: String!) { deleteRole(id: $id) }`;

describe("roles", () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(resetDatabase);

  async function managerWith(...perms: [string, string][]) {
    const user = await createUser({ roleName: "MANAGER" });
    for (const [resource, action] of perms) {
      await prisma.permission.create({ data: { resource, action, roleId: user.roleId } });
    }
    return jwtFor(app, user);
  }

  it("lets an admin create, update and delete roles", async () => {
    const admin = jwtFor(app, await createUser({ admin: true }));
    const created = await gql(app, CREATE, undefined, admin);
    expect(created.errors).toBeUndefined();
    const role = await prisma.role.findUniqueOrThrow({ where: { name: "EDITOR" } });
    expect((await gql(app, UPDATE, { id: role.id }, admin)).data?.updateRole.label).toBe("X");
    expect((await gql(app, DELETE, { id: role.id }, admin)).data?.deleteRole).toBe(true);
  });

  it("refuses role changes to a logged-in user who is not an admin", async () => {
    const manager = await managerWith(["users", "read"], ["users", "update"]);
    const target = await prisma.role.create({ data: { name: "EDITOR", label: "Editor" } });

    expect(errorCode(await gql(app, CREATE, undefined, manager))).toBe("FORBIDDEN");
    expect(errorCode(await gql(app, UPDATE, { id: target.id }, manager))).toBe("FORBIDDEN");
    expect(errorCode(await gql(app, DELETE, { id: target.id }, manager))).toBe("FORBIDDEN");
    expect(await prisma.role.findUnique({ where: { id: target.id } })).toMatchObject({ label: "Editor" });
    expect(await prisma.role.count()).toBe(2);
  });

  it("lists roles only for users who can read users", async () => {
    const reader = await managerWith(["users", "read"]);
    const plain = jwtFor(app, await createUser({ roleName: "AUTHENTICATED" }));

    expect((await gql(app, ROLES, undefined, reader)).data?.roles.length).toBeGreaterThan(0);
    expect(errorCode(await gql(app, ROLES, undefined, plain))).toBe("FORBIDDEN");
  });
});
