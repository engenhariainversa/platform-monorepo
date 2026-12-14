import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "./presentation-meta";

/**
 * JSON-LD (deploy-kit nextjs-seo-i18n): one `<script type="application/ld+json">` per page, every
 * node in one `@graph`, linked by stable `@id`s so search engines merge the graphs of all pages.
 */
export type JsonLd = Record<string, unknown>;
export type JsonLdGraph = { "@context": "https://schema.org"; "@graph": JsonLd[] };

export const ids = {
  organization: (base: string) => `${base}/#organization`,
  website: (base: string) => `${base}/#website`,
  webPage: (url: string) => `${url}#webpage`,
};

const ref = (id: string) => ({ "@id": id });

/** Home graph: the organization, the site and the page. `sameAs` are the social profiles from the CMS. */
export function homeGraph(sameAs: string[] = [], base: string = siteUrl()): JsonLdGraph {
  const url = `${base}/`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ids.organization(base),
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        url,
        logo: { "@type": "ImageObject", url: `${base}/apple-icon`, width: 180, height: 180 },
        ...(sameAs.length > 0 && { sameAs }),
      },
      {
        "@type": "WebSite",
        "@id": ids.website(base),
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        url,
        inLanguage: "pt-BR",
        publisher: ref(ids.organization(base)),
      },
      {
        "@type": "WebPage",
        "@id": ids.webPage(url),
        url,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: "pt-BR",
        isPartOf: ref(ids.website(base)),
        about: ref(ids.organization(base)),
      },
    ],
  };
}

/** For `dangerouslySetInnerHTML`: `<`, `>` and `&` escaped, so no text can close the script tag. */
export function serializeJsonLd(data: JsonLdGraph): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

/** Problems of a graph, empty when fine: context, a type and a unique id per node, every reference resolving. */
export function validateJsonLdGraph(data: JsonLdGraph): string[] {
  const problems: string[] = [];
  if (data["@context"] !== "https://schema.org") problems.push("@context must be https://schema.org");
  const defined = new Set<string>();
  for (const node of data["@graph"]) {
    if (typeof node["@type"] !== "string") problems.push("node without @type");
    const id = node["@id"];
    if (typeof id !== "string") problems.push(`${String(node["@type"])} without @id`);
    else if (defined.has(id)) problems.push(`repeated @id ${id}`);
    else defined.add(id);
  }
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === "object") {
      const node = value as JsonLd;
      if (Object.keys(node).length === 1 && typeof node["@id"] === "string" && !defined.has(node["@id"])) {
        problems.push(`reference to missing @id ${node["@id"]}`);
      }
      Object.values(node).forEach(visit);
    }
  };
  visit(data["@graph"]);
  return problems;
}
