import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, prisma } from "@repo/database";
import { GraphQLError } from "graphql";
import * as bcrypt from "bcryptjs";
import { CreateUserInput, UpdateUserInput } from "./users.types";

const USER_INCLUDE = { role: true };

/** The logged-in user calling a users mutation (req.user). */
export interface Actor {
  id?: string;
  role?: { isAdmin: boolean } | null;
}

type Tx = Prisma.TransactionClient;

/** Active members whose role is an admin role, other than `exceptId`. */
function otherActiveAdmins(tx: Tx, exceptId: string): Promise<number> {
  return tx.user.count({ where: { id: { not: exceptId }, isActive: true, role: { isAdmin: true } } });
}

const LAST_ADMIN = "O último administrador ativo não pode ser rebaixado, desativado nem excluído";

@Injectable()
export class UsersService {
  /**
   * users:* permissions let a manager run the team, not become (or overrule)
   * an admin: only an admin may hand out an admin role or touch an admin.
   */
  async assertMayManage(actor: Actor, opts: { targetId?: string; roleName?: string }): Promise<void> {
    // Nobody changes their own role, deactivates or deletes themselves, admins included.
    if (opts.targetId && actor?.id === opts.targetId && opts.roleName) {
      const self = await prisma.user.findUnique({ where: { id: opts.targetId }, include: USER_INCLUDE });
      const role = await prisma.role.findUnique({ where: { name: opts.roleName } });
      if (self && role && self.role.name !== role.name) {
        throw new ForbiddenException("Você não pode mudar o seu próprio papel");
      }
    }
    if (actor?.role?.isAdmin) return;
    if (opts.roleName) {
      const role = await prisma.role.findUnique({ where: { name: opts.roleName } });
      if (role?.isAdmin) {
        throw new ForbiddenException("Só um administrador pode atribuir um papel de administrador");
      }
    }
    if (opts.targetId) {
      const target = await prisma.user.findUnique({ where: { id: opts.targetId }, include: USER_INCLUDE });
      if (target?.role.isAdmin) {
        throw new ForbiddenException("Só um administrador pode alterar outro administrador");
      }
    }
  }

  async create(input: CreateUserInput) {
    const roleName = input.roleName || "AUTHENTICATED";
    const role = await prisma.role.findUnique({
      where: { name: roleName },
    });

    if (!role) {
      throw new NotFoundException(`Role "${roleName}" não encontrada`);
    }

    const hashedPassword = await bcrypt.hash(input.password, 12);
    return prisma.user.create({
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        username: input.username,
        password: hashedPassword,
        roleId: role.id,
      },
      include: USER_INCLUDE,
    });
  }

  async findAll() {
    return prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      include: USER_INCLUDE,
    });
  }

  async findById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      include: USER_INCLUDE,
    });
  }

  async findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      include: USER_INCLUDE,
    });
  }

  async findByUsername(username: string) {
    return prisma.user.findUnique({
      where: { username },
      include: USER_INCLUDE,
    });
  }

  async findByEmailOrUsername(identifier: string) {
    return prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { username: identifier }],
      },
      include: USER_INCLUDE,
    });
  }

  async update(id: string, input: UpdateUserInput) {
    const data: Record<string, unknown> = {};

    if (input.firstName) data.firstName = input.firstName;
    if (input.lastName) data.lastName = input.lastName;
    if (input.email) data.email = input.email;

    return this.guardLastAdmin(id, async (tx) => {
      if (input.roleName) {
        const role = await tx.role.findUnique({ where: { name: input.roleName } });
        if (!role) throw new NotFoundException(`Role "${input.roleName}" não encontrada`);
        data.roleId = role.id;
        await this.assertNotLastAdmin(tx, id, { demotesTo: role });
      }
      return tx.user.update({ where: { id }, data, include: USER_INCLUDE });
    });
  }

  async updateRole(id: string, roleName: string) {
    return this.guardLastAdmin(id, async (tx) => {
      const role = await tx.role.findUnique({ where: { name: roleName } });
      if (!role) throw new NotFoundException(`Role "${roleName}" não encontrada`);
      await this.assertNotLastAdmin(tx, id, { demotesTo: role });
      return tx.user.update({ where: { id }, data: { roleId: role.id }, include: USER_INCLUDE });
    });
  }

  /**
   * Activates or deactivates a member. A deactivated member is refused on the next request (the
   * session guard reads the row every time), and so are their API keys and presenter links.
   */
  async setActive(actor: Actor, id: string, active: boolean) {
    if (actor.id === id && !active) throw new ForbiddenException("Você não pode desativar a si mesmo");
    return this.guardLastAdmin(id, async (tx) => {
      if (!active) {
        await this.assertNotLastAdmin(tx, id, { removes: true });
        // Every login of the member ends: no refresh can bring the session back.
        await tx.staffRefreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      return tx.user.update({ where: { id }, data: { isActive: active }, include: USER_INCLUDE });
    });
  }

  /** Runs `fn` serializable: two admins demoting each other at once cannot both pass the count. */
  private async guardLastAdmin<T>(id: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
    const exists = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new NotFoundException("Usuário não encontrado");
    return prisma.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  /** Refuses when `id` is an active admin, the change removes that, and no other active admin is left. */
  private async assertNotLastAdmin(tx: Tx, id: string, change: { demotesTo?: { isAdmin: boolean }; removes?: boolean }) {
    if (change.demotesTo?.isAdmin) return;
    const target = await tx.user.findUnique({ where: { id }, include: USER_INCLUDE });
    if (!target || !target.isActive || !target.role.isAdmin) return;
    if ((await otherActiveAdmins(tx, id)) === 0) throw new ForbiddenException(LAST_ADMIN);
  }

  async delete(actor: Actor, id: string) {
    if (actor.id === id) throw new ForbiddenException("Você não pode excluir a si mesmo");
    await this.guardLastAdmin(id, (tx) => this.assertNotLastAdmin(tx, id, { removes: true }));
    try {
      return await prisma.user.delete({ where: { id } });
    } catch (e) {
      // API keys cascade; presentations are RESTRICT so a deck is never lost
      // with its author.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003") {
        throw new GraphQLError("Este usuário possui apresentações; transfira ou exclua-as antes.", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      throw e;
    }
  }

  async count() {
    return prisma.user.count();
  }

  async countAdmins() {
    const adminRole = await prisma.role.findUnique({
      where: { name: "ADMIN" },
    });
    if (!adminRole) return 0;
    return prisma.user.count({ where: { roleId: adminRole.id } });
  }

  async validatePassword(plaintext: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plaintext, hash);
  }
}
