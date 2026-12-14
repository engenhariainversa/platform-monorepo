import type { MetadataRoute } from "next";
import { unstable_noStore as noStore } from "next/cache";
import { siteUrl } from "../lib/presentation-meta";
import { DISALLOW } from "../lib/seo";

/**
 * Search engines and AI crawlers named one by one (deploy-kit nextjs-seo-i18n): `*` already allows
 * everything, the explicit group documents that we want to be read and cited. A crawler that
 * matches a named group ignores `*`, so `disallow` repeats in every group.
 */
export const CRAWLERS = [
  "Googlebot",
  "Bingbot",
  "Applebot",
  "DuckAssistBot",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "meta-externalagent",
  "Amazonbot",
];

export default function robots(): MetadataRoute.Robots {
  // Per request, so the host follows LANDING_URL of the running container (a metadata route
  // ignores `dynamic = "force-dynamic"` in Next 14 and would freeze the build's value).
  noStore();
  const base = siteUrl();
  return {
    rules: [
      { userAgent: CRAWLERS, allow: "/", disallow: DISALLOW },
      { userAgent: "*", allow: "/", disallow: DISALLOW },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
