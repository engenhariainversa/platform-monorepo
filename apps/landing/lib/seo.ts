import { siteUrl } from "./presentation-meta";

/**
 * Public, indexable pages of the landing. Sitemap and llms.txt come from here; a new public page
 * goes here too. `updated` is the last real change of the page (sitemap `lastmod`).
 *
 * Public decks are not listed: a deck reachable by its link is not necessarily one the owner
 * wants found (docs/decisions/EI-65-landing-seo.md).
 */
export const PAGES = [
  {
    path: "/",
    title: "Engenharia Inversa",
    summary: "Início: a live da semana, os episódios recentes e o que é o Engenharia Inversa.",
    updated: "2026-12-14",
    priority: 1,
  },
  {
    path: "/uso-da-marca",
    title: "Uso da marca",
    summary: "Logo e variações, área de proteção, cores, paleta clara, tipografia, usos corretos e incorretos e arquivos da marca.",
    updated: "2026-12-18",
    priority: 0.5,
  },
] as const;

/**
 * Paths no crawler enters. Pages that must stay out of the index but keep their share card (the
 * presenter link, a private deck, the print view) use `noindex` instead: a disallow would also
 * hide the card from preview bots that obey robots.txt (X, for one).
 */
export const DISALLOW = ["/api/"];

export function absoluteUrl(path: string, base: string = siteUrl()): string {
  return path === "/" ? `${base}/` : `${base}${path}`;
}
