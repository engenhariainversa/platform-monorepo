import { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@repo/database";
import { createTestApp, createUser, errorCode, gql, jwtFor, resetDatabase } from "../../test/helpers";

const DELETE = `mutation ($id: String!) { deleteUser(id: $id) }`;

describe("deleteUser", () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(resetDatabase);

  it("deletes a user who minted API keys, along with the keys", async () => {
    const admin = jwtFor(app, await createUser({ admin: true }));
    const user = await createUser({ roleName: "AUTHENTICATED" });
    await prisma.apiKey.create({
      data: { name: "k", prefix: "abcdefgh", hash: "h1", createdById: user.id, expiresAt: new Date(Date.now() + 3_600_000) },
    });

    const res = await gql(app, DELETE, { id: user.id }, admin);
    expect(res.errors).toBeUndefined();
    expect(res.data.deleteUser).toBe(true);
    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(await prisma.apiKey.count()).toBe(0);
  });

  it("deletes a user who only minted presenter links, along with the links", async () => {
    const adminUser = await createUser({ admin: true });
    const admin = jwtFor(app, adminUser);
    const user = await createUser({ roleName: "AUTHENTICATED" });
    const deck = await prisma.presentation.create({ data: { slug: "deck", title: "Deck", createdById: adminUser.id } });
    await prisma.presenterLink.create({
      data: {
        presentationId: deck.id,
        name: "l",
        prefix: "abcdefgh",
        hash: "h3",
        createdById: user.id,
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    });

    const res = await gql(app, DELETE, { id: user.id }, admin);
    expect(res.errors).toBeUndefined();
    expect(res.data.deleteUser).toBe(true);
    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(await prisma.presenterLink.count()).toBe(0);
    expect(await prisma.presentation.count()).toBe(1);
  });

  it("refuses to delete a user who owns presentations, and deletes nothing", async () => {
    const admin = jwtFor(app, await createUser({ admin: true }));
    const user = await createUser({ roleName: "AUTHENTICATED" });
    await prisma.apiKey.create({
      data: { name: "k", prefix: "abcdefgh", hash: "h2", createdById: user.id, expiresAt: new Date(Date.now() + 3_600_000) },
    });
    await prisma.presentation.create({ data: { slug: "deck", title: "Deck", createdById: user.id } });

    const res = await gql(app, DELETE, { id: user.id }, admin);
    expect(errorCode(res)).toBe("BAD_USER_INPUT");
    expect(res.errors?.[0].message).toBe("Este usuário possui apresentações; transfira ou exclua-as antes.");
    expect(await prisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
    expect(await prisma.apiKey.count()).toBe(1);
    expect(await prisma.presentation.count()).toBe(1);
  });
});

describe("user access", () => {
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
    return { user, token: jwtFor(app, user) };
  }

  const USER = `query ($id: String!) { user(id: $id) { id email } }`;
  const CREATE = `mutation ($role: String) {
    createUser(input: { firstName: "A", lastName: "B", email: "new@test.dev", username: "new", password: "pw-123456", roleName: $role }) { id }
  }`;
  const UPDATE = `mutation ($id: String!, $role: String, $email: String) {
    updateUser(id: $id, input: { roleName: $role, email: $email }) { id }
  }`;
  const UPDATE_ROLE = `mutation ($id: String!, $role: String!) { updateUserRole(id: $id, roleName: $role) { id } }`;

  it("reads a user by id only with users:read", async () => {
    const other = await createUser({ roleName: "AUTHENTICATED" });
    const plain = jwtFor(app, await createUser({ roleName: "AUTHENTICATED" }));
    const { token: reader } = await managerWith(["users", "read"]);

    expect(errorCode(await gql(app, USER, { id: other.id }, plain))).toBe("FORBIDDEN");
    expect((await gql(app, USER, { id: other.id }, reader)).data?.user.id).toBe(other.id);
  });

  it("does not let a non-admin give anyone an admin role", async () => {
    const { user: self, token } = await managerWith(["users", "create"], ["users", "update"]);
    await createUser({ admin: true }); // makes sure the ADMIN role exists

    expect(errorCode(await gql(app, CREATE, { role: "ADMIN" }, token))).toBe("FORBIDDEN");
    expect(errorCode(await gql(app, UPDATE, { id: self.id, role: "ADMIN" }, token))).toBe("FORBIDDEN");
    expect(errorCode(await gql(app, UPDATE_ROLE, { id: self.id, role: "ADMIN" }, token))).toBe("FORBIDDEN");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: self.id }, include: { role: true } })).role.name).toBe("MANAGER");
    expect(await prisma.user.count({ where: { email: "new@test.dev" } })).toBe(0);
  });

  it("does not let a non-admin change or delete an admin", async () => {
    const { token } = await managerWith(["users", "update"], ["users", "delete"]);
    const admin = await createUser({ admin: true });

    expect(errorCode(await gql(app, UPDATE, { id: admin.id, email: "x@test.dev" }, token))).toBe("FORBIDDEN");
    expect(errorCode(await gql(app, UPDATE_ROLE, { id: admin.id, role: "MANAGER" }, token))).toBe("FORBIDDEN");
    expect(errorCode(await gql(app, DELETE, { id: admin.id }, token))).toBe("FORBIDDEN");
    expect(await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).toMatchObject({ email: admin.email });
  });

  it("still lets a manager with users permissions manage non-admin users", async () => {
    const { token } = await managerWith(["users", "create"], ["users", "update"]);
    await createUser({ roleName: "AUTHENTICATED" }); // makes sure the role exists
    const res = await gql(app, CREATE, { role: "AUTHENTICATED" }, token);
    expect(res.errors).toBeUndefined();
    const id = res.data.createUser.id;
    expect((await gql(app, UPDATE_ROLE, { id, role: "MANAGER" }, token)).errors).toBeUndefined();
  });

  it("lets an admin promote a user to admin", async () => {
    const admin = jwtFor(app, await createUser({ admin: true }));
    const user = await createUser({ roleName: "AUTHENTICATED" });
    expect((await gql(app, UPDATE_ROLE, { id: user.id, role: "ADMIN" }, admin)).errors).toBeUndefined();
  });
});
