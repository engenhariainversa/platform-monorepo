import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, siteUrl } from "./presentation-meta";
import { PAGES, absoluteUrl } from "./seo";

/** `/llms.txt` (llmstxt.org): what the site is and its pages, for AI answers. Built from PAGES. */
export function llmsTxt(base: string = siteUrl()): string {
  const pages = PAGES.map((page) => `- [${page.title}](${absoluteUrl(page.path, base)}): ${page.summary}`);
  return [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_TAGLINE} ${SITE_DESCRIPTION}`,
    "",
    "Canal de desenvolvimento mobile em português: lives e episódios no YouTube, construindo projetos reais passo a passo.",
    "",
    "## Páginas",
    "",
    ...pages,
    "",
  ].join("\n");
}
