import type { Metadata } from "next";
import { Navbar } from "../components/navbar";
import { Hero } from "../components/hero";
import { LiveSection } from "../components/live-section";
import { EpisodesSection } from "../components/episodes-section";
import { AboutSection } from "../components/about-section";
import { Footer } from "../components/footer";
import { JsonLd } from "../components/json-ld";
import { homeGraph } from "../lib/jsonld";
import { landingContent } from "../lib/landing-content";
import { siteUrl } from "../lib/presentation-meta";

// Rendered per request on the server: the CMS content is in the first HTML, and the live badge
// follows the clock. An API outage serves the last good content (lib/last-good.ts).
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return { alternates: { canonical: `${siteUrl()}/` } };
}

export default async function Page() {
  const content = await landingContent();
  // The social profiles the footer shows, as the organization's `sameAs`.
  const sameAs =
    content?.footerSection?.socialLinksEnabled === false
      ? []
      : (content?.socialLinks ?? []).map((link) => link.url.trim()).filter((url) => url.startsWith("https://"));
  return (
    <>
      <JsonLd data={homeGraph(sameAs)} />
      <Navbar />
      <main>
        <Hero content={content} />
        <LiveSection content={content} />
        <EpisodesSection content={content} />
        <AboutSection content={content} />
      </main>
      <Footer content={content} />
    </>
  );
}
