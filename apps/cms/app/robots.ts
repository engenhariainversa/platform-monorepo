import type { MetadataRoute } from "next";

/** The admin panel is not for search engines or AI crawlers. Pages also carry `noindex`. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
