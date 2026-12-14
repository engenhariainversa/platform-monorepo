import { Logger } from "@nestjs/common";
import type { GraphQLFormattedError } from "graphql";
import { STATUS_CODES, isErrorCode } from "./error-codes";
import { currentRequestId } from "./request-context";

const logger = new Logger("GraphQL");

function statusOf(extensions: Record<string, unknown>): number | undefined {
  const original = extensions.originalError as { statusCode?: unknown } | undefined;
  const status = original?.statusCode ?? extensions.status;
  return typeof status === "number" ? status : undefined;
}

/**
 * `formatError` of the GraphQLModule: the last barrier before the response.
 * - Expected errors (a catalog code, or an HttpException with a 4xx status) keep their message.
 * - Anything else (Prisma, a bug, a thrown `Error`) becomes `UNKNOWN` with the request id; the
 *   real error goes to the log with the same id. Prisma errors carry SQL, paths and values.
 * - `stacktrace` and `originalError` never leave.
 */
export function formatGraphQLError(formatted: GraphQLFormattedError, error?: unknown): GraphQLFormattedError {
  const ext: Record<string, unknown> = { ...(formatted.extensions ?? {}) };
  let code = typeof ext.code === "string" ? ext.code : undefined;
  const status = statusOf(ext);
  if (code === "INTERNAL_SERVER_ERROR" && status !== undefined && status >= 400 && status < 500) {
    code = STATUS_CODES[status] ?? "BAD_REQUEST";
  }
  delete ext.stacktrace;
  delete ext.originalError;
  delete ext.status;

  if (!isErrorCode(code) || code === "UNKNOWN") {
    const requestId = currentRequestId();
    logger.error(
      `request ${requestId ?? "-"}: ${formatted.message}`,
      (error as { originalError?: Error })?.originalError?.stack ?? (error as Error | undefined)?.stack,
    );
    return { message: "UNKNOWN", path: formatted.path, extensions: { code: "UNKNOWN", requestId } };
  }
  return { message: formatted.message, path: formatted.path, extensions: { ...ext, code } };
}
