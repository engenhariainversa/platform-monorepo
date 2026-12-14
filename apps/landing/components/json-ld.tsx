import { type JsonLdGraph, serializeJsonLd } from "../lib/jsonld";

/** Structured data in the server HTML. */
export function JsonLd({ data }: { data: JsonLdGraph }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
