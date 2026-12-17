/**
 * Every `extensions.code` the API may send. A code outside this list never reaches a client:
 * `formatGraphQLError` turns it into UNKNOWN. A new code goes here in the same PR that throws it
 * (`error-codes.test.ts` scans the source for `code: "..."`).
 *
 * Today the messages of expected errors are still Portuguese sentences the CMS shows as they are.
 * The deploy-kit catalog sends only the code and lets the client translate; moving there is a
 * later step, together with the CMS translations (see docs/decisions/EI-64-backend-base.md).
 */
export const ERROR_CODES = [
  // Nest HttpException statuses (@nestjs/apollo and formatSocketResult) and the ones we map below.
  "BAD_REQUEST",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "FILE_TOO_LARGE",
  "RATE_LIMITED",
  // Apollo errors the client needs as they are (malformed query, bad variable).
  "GRAPHQL_PARSE_FAILED",
  "GRAPHQL_VALIDATION_FAILED",
  "BAD_USER_INPUT",
  // Domain codes the CMS and the landing check.
  "INVALID_SLIDE_CONTENT",
  "INVALID_SLUG",
  "SLUG_TAKEN",
  "UNKNOWN_TEMPLATE",
  // Anything unexpected, masked.
  "UNKNOWN",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && (ERROR_CODES as readonly string[]).includes(value);
}

/** Client-error statuses @nestjs/apollo leaves as INTERNAL_SERVER_ERROR (it maps only 400/401/403/422). */
export const STATUS_CODES: Record<number, ErrorCode> = {
  400: "BAD_REQUEST",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  413: "FILE_TOO_LARGE",
  422: "BAD_USER_INPUT",
  429: "RATE_LIMITED",
};
