/**
 * Engenharia Inversa brand system — the single source for colours and type.
 *
 * Values come from the brand book (Protocolo A.R.T., BRAND ASSETS/MARCA.txt).
 * Tailwind (tailwind.config.ts), the slide canvas, the share cards rendered by
 * Satori (which only takes inline styles) and the public "Uso da marca" page all
 * read from here, so a colour is never typed twice.
 */

export type BrandColorName = "azul" | "amarelo" | "verde" | "laranja" | "preto" | "branco";

export type BrandColor = {
  name: string;
  role: string;
  hex: string;
  rgb: readonly [number, number, number];
  cmyk: readonly [number, number, number, number];
  /** Colour of text set on top of this one. */
  on: string;
};

export const BRAND_COLORS: Record<BrandColorName, BrandColor> = {
  azul: {
    name: "Azul",
    role: "Primária — tecnologia, confiança, sabedoria",
    hex: "#227DDA",
    rgb: [34, 125, 218],
    cmyk: [84, 43, 0, 15],
    on: "#F9F8F7",
  },
  amarelo: {
    name: "Amarelo",
    role: "Felicidade, inspiração, jovialidade",
    hex: "#F8D823",
    rgb: [248, 216, 35],
    cmyk: [0, 13, 86, 3],
    on: "#272525",
  },
  laranja: {
    name: "Laranja",
    role: "Energia, alegria",
    hex: "#EC5F2D",
    rgb: [236, 95, 45],
    cmyk: [0, 60, 81, 7],
    on: "#272525",
  },
  verde: {
    name: "Verde",
    role: "Equilíbrio, esperança, segurança",
    hex: "#2CC05E",
    rgb: [44, 192, 94],
    cmyk: [77, 0, 51, 25],
    on: "#272525",
  },
  preto: {
    name: "Preto",
    role: "Neutro — contraste e camada premium",
    hex: "#272525",
    rgb: [39, 37, 37],
    cmyk: [0, 5, 5, 85],
    on: "#F9F8F7",
  },
  branco: {
    name: "Branco",
    role: "Neutro — contraste e legibilidade",
    hex: "#F9F8F7",
    rgb: [249, 248, 247],
    cmyk: [0, 0, 1, 2],
    on: "#272525",
  },
};

/** Display order on the brand page: primary first, accents, then neutrals. */
export const BRAND_COLOR_ORDER: readonly BrandColorName[] = [
  "azul",
  "amarelo",
  "laranja",
  "verde",
  "preto",
  "branco",
];

/**
 * The dark interface built on the brand neutrals. Surfaces are tints of the
 * brand black (#272525), text is the brand white. Only the steps between the
 * two neutrals are derived; every accent is a brand colour as-is.
 */
export const THEME = {
  background: BRAND_COLORS.preto.hex,
  surfaceLowest: "#1D1B1B",
  surfaceLow: "#2C2A2A",
  surface: "#322F2F",
  surfaceHigh: "#3B3838",
  surfaceHighest: "#464242",
  surfaceBright: "#514C4C",
  onSurface: BRAND_COLORS.branco.hex,
  onSurfaceVariant: "#C9C3BE",
  outline: "#8F8884",
  outlineVariant: "#4F4A4A",
} as const;

/**
 * The light interface, same keys as THEME. Surfaces are the brand white and steps from it toward the
 * brand black; text is the brand black. Only the neutral steps are derived. Every pair used for text
 * passes WCAG AA (4.5:1) and outlines 3:1 on every surface (contrast.test.ts).
 */
export const THEME_LIGHT = {
  background: BRAND_COLORS.branco.hex,
  surfaceLowest: "#FFFFFF",
  surfaceLow: "#F3F2F1",
  surface: "#EEEDEC",
  surfaceHigh: "#E8E7E6",
  surfaceHighest: "#E2E1E0",
  surfaceBright: "#FFFFFF",
  onSurface: BRAND_COLORS.preto.hex,
  onSurfaceVariant: "#5C5A5A",
  outline: "#716F6E",
  outlineVariant: "#DAD8D8",
} as const satisfies Record<keyof typeof THEME, string>;

export type AccentName = "azul" | "amarelo" | "laranja" | "verde";

/**
 * How each accent is used on the light surfaces. `fill` is a background with `onFill` text on it;
 * `text` is the accent as text, links and icons. On a light background the brand accents are too
 * light to read as text (azul 3.95:1, laranja 3.17:1, verde 2.25:1, amarelo 1.33:1 on the brand
 * white), so `text` is the same hue darkened until it passes AA on every light surface. The
 * primary action fills with the dark azul: white on the brand azul is 3.95:1.
 */
export const LIGHT_ACCENTS: Record<AccentName, { fill: string; onFill: string; text: string }> = {
  azul: { fill: "#1B64AE", onFill: BRAND_COLORS.branco.hex, text: "#1B64AE" },
  amarelo: { fill: BRAND_COLORS.amarelo.hex, onFill: BRAND_COLORS.preto.hex, text: "#706110" },
  laranja: { fill: BRAND_COLORS.laranja.hex, onFill: BRAND_COLORS.preto.hex, text: "#A84320" },
  verde: { fill: BRAND_COLORS.verde.hex, onFill: BRAND_COLORS.preto.hex, text: "#1A7137" },
};

/** Functional error colours of the light interface (never a brand orange). */
export const LIGHT_ERROR = { text: "#B3261E", fill: "#B3261E", onFill: BRAND_COLORS.branco.hex, container: "#FFDAD6", onContainer: "#410E0B" } as const;

/** WCAG 2 relative luminance of a #RRGGBB colour. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio between two #RRGGBB colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The brand stripe: the four accent colours as solid, equal bands. It replaces
 * the old "pipeline" gradient — the identity uses flat colour, never gradients.
 * Every stop carries a unit: Satori rejects unitless stops
 * (docs/lessons/2026-11-23-next-og-gradient-stop-without-unit.md).
 */
export const BRAND_STRIPE = `linear-gradient(90deg, ${BRAND_COLORS.azul.hex} 0%, ${BRAND_COLORS.azul.hex} 25%, ${BRAND_COLORS.amarelo.hex} 25%, ${BRAND_COLORS.amarelo.hex} 50%, ${BRAND_COLORS.verde.hex} 50%, ${BRAND_COLORS.verde.hex} 75%, ${BRAND_COLORS.laranja.hex} 75%, ${BRAND_COLORS.laranja.hex} 100%)`;

export const BRAND_FONTS = {
  /** Display face: always uppercase, tracking -25 (-0.025em). Titles and short, high-impact copy. */
  display: { family: "Realce", tracking: "-0.025em", source: "https://www-plau-co.rds.land/realce" },
  /** Support face: running text, secondary titles and interface. Tracking -50 in layout tools. */
  body: { family: "Overused Grotesk", tracking: "-0.05em", source: "https://github.com/RandomMaerks/Overused-Grotesk" },
} as const;

export const BRAND_TAGLINE = "Desmontar para construir melhor.";
export const BRAND_NAME = "Engenharia Inversa";
