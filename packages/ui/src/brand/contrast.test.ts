import { describe, expect, it } from "vitest";
import { BRAND_COLORS, LIGHT_ACCENTS, LIGHT_ERROR, THEME, THEME_LIGHT, contrastRatio } from "./tokens";

const AA_TEXT = 4.5;
const AA_UI = 3;

const lightSurfaces = Object.entries({
  background: THEME_LIGHT.background,
  surfaceLowest: THEME_LIGHT.surfaceLowest,
  surfaceLow: THEME_LIGHT.surfaceLow,
  surface: THEME_LIGHT.surface,
  surfaceHigh: THEME_LIGHT.surfaceHigh,
  surfaceHighest: THEME_LIGHT.surfaceHighest,
});

describe("contrastRatio", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBe(1);
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
  });
});

describe("light palette (WCAG AA)", () => {
  describe.each(lightSurfaces)("on %s", (_, surface) => {
    it("text and secondary text pass 4.5:1", () => {
      expect(contrastRatio(THEME_LIGHT.onSurface, surface)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastRatio(THEME_LIGHT.onSurfaceVariant, surface)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it("every accent as text and the error text pass 4.5:1", () => {
      for (const accent of Object.values(LIGHT_ACCENTS)) {
        expect(contrastRatio(accent.text, surface)).toBeGreaterThanOrEqual(AA_TEXT);
      }
      expect(contrastRatio(LIGHT_ERROR.text, surface)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it("outlines pass 3:1 (form fields, controls)", () => {
      expect(contrastRatio(THEME_LIGHT.outline, surface)).toBeGreaterThanOrEqual(AA_UI);
    });
  });

  it("text on every fill passes 4.5:1", () => {
    for (const accent of Object.values(LIGHT_ACCENTS)) {
      expect(contrastRatio(accent.onFill, accent.fill)).toBeGreaterThanOrEqual(AA_TEXT);
    }
    expect(contrastRatio(LIGHT_ERROR.onFill, LIGHT_ERROR.fill)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(LIGHT_ERROR.onContainer, LIGHT_ERROR.container)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("keeps the brand fills where they pass (yellow, orange, green with black text)", () => {
    expect(LIGHT_ACCENTS.amarelo.fill).toBe(BRAND_COLORS.amarelo.hex);
    expect(LIGHT_ACCENTS.laranja.fill).toBe(BRAND_COLORS.laranja.hex);
    expect(LIGHT_ACCENTS.verde.fill).toBe(BRAND_COLORS.verde.hex);
  });
});

describe("dark palette", () => {
  it("text and secondary text pass 4.5:1 on every surface", () => {
    for (const surface of [THEME.background, THEME.surfaceLowest, THEME.surfaceLow, THEME.surface, THEME.surfaceHigh, THEME.surfaceHighest]) {
      expect(contrastRatio(THEME.onSurface, surface)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastRatio(THEME.onSurfaceVariant, surface)).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  // Known gap, for the theme PR: the primary button (white on the brand azul) is 3.95:1, AA only
  // for large text (3:1). The light palette avoids it with the dark azul.
  it("documents the primary button gap", () => {
    const ratio = contrastRatio(BRAND_COLORS.azul.on, BRAND_COLORS.azul.hex);
    expect(ratio).toBeGreaterThanOrEqual(AA_UI);
    expect(ratio).toBeLessThan(AA_TEXT);
  });
});
