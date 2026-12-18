import { beforeAll, describe, expect, it } from "vitest";
import { type JsonLdGraph, validateJsonLdGraph } from "../lib/jsonld";
import { SITE_NAME } from "../lib/presentation-meta";
import { PAGES } from "../lib/seo";

/**
 * The served HTML of every public page: status, one <h1> with text, title, description, canonical,
 * OG image and (home) a valid JSON-LD graph, all without running JavaScript. CI runs it with the
 * API unreachable, the hardest case: the built-in copy must still be in the server HTML.
 */
const BASE = (process.env.RENDERED_BASE_URL ?? "http://127.0.0.1:4052").replace(/\/+$/, "");
const SITE = (process.env.LANDING_URL ?? "https://engenhariainversa.com.br").replace(/\/+$/, "");

const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const attr = (html: string, pattern: RegExp) => {
  const m = html.match(pattern);
  return m ? decode(m[1]!) : undefined;
};
/** Visible text only: every <script> goes (the RSC payload repeats the text and would hide a failure). */
const visibleText = (html: string) =>
  decode(html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

describe.each(PAGES.map((p) => [p.path] as const))("served HTML of %s", (path) => {
  let status = 0;
  let html = "";
  beforeAll(async () => {
    const res = await fetch(`${BASE}${path}`);
    status = res.status;
    html = await res.text();
  });

  it("answers 200 with one <h1> that has text", () => {
    expect(status).toBe(200);
    const h1s = html.match(/<h1[\s>][\s\S]*?<\/h1>/g) ?? [];
    expect(h1s).toHaveLength(1);
    expect(visibleText(h1s[0]!).length).toBeGreaterThan(3);
  });

  it("has title, description, canonical and an OG image in the head", () => {
    const head = html.slice(0, html.indexOf("</head>"));
    expect(attr(head, /<title>([^<]*)<\/title>/)).toContain(SITE_NAME);
    expect(attr(head, /<meta name="description" content="([^"]*)"/)?.length).toBeGreaterThan(50);
    expect(attr(head, /<link rel="canonical" href="([^"]*)"/)?.replace(/\/$/, "")).toBe(`${SITE}${path}`.replace(/\/$/, ""));
    expect(attr(head, /<meta property="og:image" content="([^"]*)"/)).toMatch(/^https:\/\//);
  });

  it("loads nothing from Google Fonts", () => {
    expect(html).not.toContain("fonts.googleapis.com");
  });

  if (path === "/") {
    it("has exactly one valid JSON-LD graph", () => {
      const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
      expect(scripts).toHaveLength(1);
      expect(validateJsonLdGraph(JSON.parse(scripts[0]![1]!) as JsonLdGraph)).toEqual([]);
    });
  }
});
