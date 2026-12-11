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
