import type { MetadataRoute } from "next";
import { PAGES, absoluteUrl } from "../lib/seo";

// Per request, so the URLs follow LANDING_URL of the running container, not the build's.
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((page) => ({
    url: absoluteUrl(page.path),
    lastModified: page.updated,
    priority: page.priority,
  }));
}
