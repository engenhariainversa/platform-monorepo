import "reflect-metadata";
import { GUARDS_METADATA } from "@nestjs/common/constants";
import { ModulesContainer } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import { describe, expect, it } from "vitest";
import { AppModule } from "../app.module";
import { RESOURCE_KEY, ROLES_KEY } from "../common/roles.decorator";
import { RolesGuard } from "../common/roles.guard";

const RESOLVER_TYPE = "graphql:resolver_type";
const RESOLVER_NAME = "graphql:resolver_name";

/**
 * Mutations that are allowed without a role permission check (RolesGuard +
 * @Resource/@Roles). Each one carries the reason it is safe; adding to this
 * list is a security decision, reviewed like one.
 */
const REVIEWED_EXCEPTIONS: Record<string, string> = {
  login: "anonymous by design: it is how a session starts",
  setupAdmin: "anonymous, only for STAFF_BOOTSTRAP_EMAILS and refused once any admin exists",
  staffRefreshSession: "anonymous: the opaque refresh token is the credential (rotation per family)",
  logout: "anonymous: holding the refresh token is the proof; it only revokes that family",
  realtimeTicket: "GqlAuthGuard: any staff session; a 60 s socket ticket of the caller, no data change",
  sendReaction: "anonymous viewer reaction, only over a socket, rate limited per socket",
  startLive: "GqlLiveControlGuard: presentations:update or the deck's presenter link",
  stopLive: "GqlLiveControlGuard",
  setLiveSlide: "GqlLiveControlGuard",
  movePointer: "GqlLiveControlGuard",
  setLiveOptions: "GqlLiveControlGuard",
};

interface Operation {
  resolver: string;
  name: string;
  guards: unknown[];
  hasPermissionMeta: boolean;
}

async function mutations(): Promise<Operation[]> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const ops: Operation[] = [];
  const seen = new Set<unknown>();
  for (const mod of moduleRef.get(ModulesContainer).values()) {
    for (const wrapper of mod.providers.values()) {
      const type = wrapper.metatype as (new (...args: unknown[]) => unknown) | undefined;
      if (!type || typeof type !== "function" || seen.has(type)) continue;
      seen.add(type);
      const proto = type.prototype as Record<string, unknown> | undefined;
      if (!proto) continue;
      for (const key of Object.getOwnPropertyNames(proto)) {
        // Descriptor, not proto[key]: some providers have getters that need an instance.
        const method = Object.getOwnPropertyDescriptor(proto, key)?.value;
        if (typeof method !== "function" || key === "constructor") continue;
        if (Reflect.getMetadata(RESOLVER_TYPE, method) !== "Mutation") continue;
        const guards = [
          ...(Reflect.getMetadata(GUARDS_METADATA, type) ?? []),
          ...(Reflect.getMetadata(GUARDS_METADATA, method) ?? []),
        ];
        const hasPermissionMeta = [RESOURCE_KEY, ROLES_KEY].some(
          (k) => Reflect.getMetadata(k, method) !== undefined || Reflect.getMetadata(k, type) !== undefined,
        );
        ops.push({ resolver: type.name, name: Reflect.getMetadata(RESOLVER_NAME, method) ?? key, guards, hasPermissionMeta });
      }
    }
  }
  await moduleRef.close();
  return ops;
}

describe("mutation authorization", () => {
  it("finds the mutations of the schema", async () => {
    const names = (await mutations()).map((m) => m.name);
    expect(names).toContain("createPresentation");
    expect(names).toContain("deleteUser");
  });

  it("checks a role permission on every mutation, except the reviewed ones", async () => {
    const unchecked = (await mutations())
      .filter((m) => !(m.guards.includes(RolesGuard) && m.hasPermissionMeta))
      .filter((m) => !(m.name in REVIEWED_EXCEPTIONS))
      .map((m) => `${m.resolver}.${m.name}`);
    expect(unchecked).toEqual([]);
  });

  it("keeps the reviewed exceptions in sync with the schema", async () => {
    const names = new Set((await mutations()).map((m) => m.name));
    const stale = Object.keys(REVIEWED_EXCEPTIONS).filter((n) => !names.has(n));
    expect(stale).toEqual([]);
  });
});
