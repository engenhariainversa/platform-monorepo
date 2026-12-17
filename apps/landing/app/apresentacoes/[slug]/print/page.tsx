import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchPresentationBySlug } from "../../../../lib/fetch-presentation";
import { PublicPrint } from "../../../../components/public-deck";
import { presentationUrl } from "../../../../lib/presentation-meta";

export const dynamic = "force-dynamic";

// The print view repeats the deck page: never indexed, and its canonical is the deck.
export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  return {
    robots: { index: false, follow: false },
    alternates: { canonical: presentationUrl(params.slug) },
  };
}

export default async function PresentationPrintPage({ params }: { params: { slug: string } }) {
  const presentation = await fetchPresentationBySlug(params.slug);
  if (!presentation) notFound();
  return <PublicPrint presentation={presentation} />;
}
