import { describe, expect, it } from "vitest";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import { homeGraph, serializeJsonLd, validateJsonLdGraph } from "./jsonld";
import { llmsTxt } from "./llms";
import { PAGES } from "./seo";

describe("robots and sitemap", () => {
  it("point at the running site and keep internal paths out in every group", () => {
    process.env.LANDING_URL = "https://example.com/";
    const r = robots();
    expect(r.sitemap).toBe("https://example.com/sitemap.xml");
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    for (const rule of rules) expect(rule.disallow).toEqual(["/api/"]);
    expect(sitemap().map((e) => e.url)).toEqual(["https://example.com/", "https://example.com/uso-da-marca"]);
    delete process.env.LANDING_URL;
  });

  it("lists only real dates", () => {
    for (const page of PAGES) expect(page.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("home JSON-LD", () => {
  it("is a valid graph", () => {
    expect(validateJsonLdGraph(homeGraph(["https://youtube.com/@x"], "https://example.com"))).toEqual([]);
  });

  it("cannot close its script tag", () => {
    const data = homeGraph(["https://x.test/</script><script>alert(1)</script>"], "https://example.com");
    expect(serializeJsonLd(data)).not.toContain("</script>");
  });

  it("catches a dangling reference", () => {
    const data = homeGraph([], "https://example.com");
    data["@graph"].pop();
    data["@graph"].push({ "@type": "WebPage", "@id": "x", isPartOf: { "@id": "missing" } });
    expect(validateJsonLdGraph(data)).toContain("reference to missing @id missing");
  });
});

describe("llms.txt", () => {
  it("lists every public page with its absolute URL", () => {
    const text = llmsTxt("https://example.com");
    expect(text.startsWith("# Engenharia Inversa\n")).toBe(true);
    for (const page of PAGES) expect(text).toContain(page.path === "/" ? "https://example.com/)" : `https://example.com${page.path})`);
  });
});
