import { LANDING_PAGE_CONTENT } from "@repo/graphql";
import type { LandingPageContent } from "@repo/types";
import { graphqlRequest } from "./graphql-request";
import { withLastGood } from "./last-good";

/**
 * The CMS content of the home, read on the server so the first HTML carries the text (crawlers,
 * AI answers, link previews and slow phones see it without JavaScript). With the API down it is
 * the last good answer of this process, else `null` and each section falls back to its own copy.
 */
export function landingContent(): Promise<LandingPageContent | null> {
  return withLastGood("landing-content", () => graphqlRequest<LandingPageContent>(LANDING_PAGE_CONTENT), null);
}
