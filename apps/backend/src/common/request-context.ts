import { AsyncLocalStorage } from "async_hooks";
import { randomUUID } from "crypto";
import { Injectable, type NestMiddleware } from "@nestjs/common";

export const REQUEST_ID_HEADER = "x-request-id";
const SAFE_ID = /^[A-Za-z0-9._-]{1,64}$/;

/** Reuses a well-formed incoming id; anything else gets a new one. Never reflects arbitrary input. */
export function requestIdOf(incoming: string | string[] | undefined): string {
  const value = Array.isArray(incoming) ? incoming[0] : incoming;
  return value !== undefined && SAFE_ID.test(value) ? value : randomUUID();
}

const storage = new AsyncLocalStorage<{ requestId: string }>();

/** The id of the HTTP request being handled, for logs and masked errors. */
export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}

/**
 * Gives every HTTP request an id (`X-Request-Id` in and out) and keeps it in an
 * AsyncLocalStorage, so the GraphQL `formatError` can log and return it.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(
    req: { headers: Record<string, string | string[] | undefined> },
    res: { setHeader(name: string, value: string): unknown },
    next: () => void,
  ): void {
    const requestId = requestIdOf(req.headers[REQUEST_ID_HEADER]);
    res.setHeader("X-Request-Id", requestId);
    storage.run({ requestId }, next);
  }
}
