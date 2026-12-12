import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Logo } from "./logo";
import { LOGO_GEOMETRY } from "./logo-data";
import { BRAND_COLORS, BRAND_STRIPE } from "./tokens";

describe("Logo", () => {
  it("renders the horizontal imagotipo in currentColor with an accessible name by default", () => {
    const html = renderToStaticMarkup(<Logo className="h-8" />);
    expect(html).toContain(`viewBox="${LOGO_GEOMETRY.imagotipo.viewBox}"`);
    expect(html).toContain('fill="currentColor"');
    expect(html).toContain('role="img"');
    expect(html).toContain("<title>Engenharia Inversa</title>");
    expect(html.match(/<path /g)).toHaveLength(LOGO_GEOMETRY.imagotipo.paths.length);
  });

  it("hides itself from assistive tech when title is null", () => {
    const html = renderToStaticMarkup(<Logo variant="simbolo" title={null} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("<title>");
    expect(html).not.toContain("role=");
  });

  it("has geometry for every construction of the kit", () => {
    expect(Object.keys(LOGO_GEOMETRY).sort()).toEqual([
      "imagotipo",
      "imagotipo-contorno",
      "imagotipo-empilhado",
      "isotipo",
      "isotipo-contorno",
      "logotipo",
      "simbolo",
    ]);
  });
});

describe("brand tokens", () => {
  it("keeps hex and RGB in agreement", () => {
    for (const color of Object.values(BRAND_COLORS)) {
      const rgb = [1, 3, 5].map((i) => parseInt(color.hex.slice(i, i + 2), 16));
      expect(rgb).toEqual([...color.rgb]);
    }
  });

  it("gives every stripe stop a unit (Satori rejects unitless stops)", () => {
    const stops = BRAND_STRIPE.slice(BRAND_STRIPE.indexOf("(") + 1, -1).split(",").slice(1);
    for (const stop of stops) expect(stop.trim()).toMatch(/^#[0-9A-F]{6} \d+%$/);
  });
});
