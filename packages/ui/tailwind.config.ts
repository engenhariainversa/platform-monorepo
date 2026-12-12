import type { Config } from "tailwindcss";
import { BRAND_COLORS, THEME } from "./src/brand/tokens";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // Engenharia Inversa brand (src/brand/tokens.ts). The semantic names are
      // the ones the components already use; only their values changed with the
      // EI-58 rebrand: primary = azul, secondary = amarelo, tertiary = verde,
      // surfaces = tints of the brand black, text = the brand white.
      colors: {
        brand: {
          azul: BRAND_COLORS.azul.hex,
          amarelo: BRAND_COLORS.amarelo.hex,
          verde: BRAND_COLORS.verde.hex,
          laranja: BRAND_COLORS.laranja.hex,
          preto: BRAND_COLORS.preto.hex,
          branco: BRAND_COLORS.branco.hex,
        },

        // Surface & Background
        surface: {
          DEFAULT: THEME.background,
          dim: THEME.surfaceLowest,
          bright: THEME.surfaceBright,
        },
        "surface-container": {
          lowest: THEME.surfaceLowest,
          low: THEME.surfaceLow,
          DEFAULT: THEME.surface,
          high: THEME.surfaceHigh,
          highest: THEME.surfaceHighest,
        },
        "on-surface": {
          DEFAULT: THEME.onSurface,
          variant: THEME.onSurfaceVariant,
        },
        "inverse-surface": THEME.onSurface,
        "inverse-on-surface": THEME.background,
        background: THEME.background,
        "on-background": THEME.onSurface,
        "surface-variant": THEME.surfaceHighest,
        "surface-tint": BRAND_COLORS.azul.hex,

        // Outline
        outline: {
          DEFAULT: THEME.outline,
          variant: THEME.outlineVariant,
        },

        // Primary (Azul)
        primary: {
          DEFAULT: BRAND_COLORS.azul.hex,
          container: BRAND_COLORS.azul.hex,
          fixed: "#D3E5F8",
          "fixed-dim": "#7FB5EC",
        },
        "on-primary": {
          DEFAULT: BRAND_COLORS.azul.on,
          container: BRAND_COLORS.azul.on,
          fixed: "#0B2A49",
          "fixed-variant": "#134A82",
        },
        "inverse-primary": "#1B64AE",

        // Secondary (Amarelo)
        secondary: {
          DEFAULT: BRAND_COLORS.amarelo.hex,
          container: BRAND_COLORS.amarelo.hex,
          fixed: "#FCEF9F",
          "fixed-dim": BRAND_COLORS.amarelo.hex,
        },
        "on-secondary": {
          DEFAULT: BRAND_COLORS.amarelo.on,
          container: BRAND_COLORS.amarelo.on,
          fixed: BRAND_COLORS.amarelo.on,
          "fixed-variant": "#5C4F00",
        },

        // Tertiary (Verde)
        tertiary: {
          DEFAULT: BRAND_COLORS.verde.hex,
          container: BRAND_COLORS.verde.hex,
          fixed: "#C3EECF",
          "fixed-dim": BRAND_COLORS.verde.hex,
        },
        "on-tertiary": {
          DEFAULT: BRAND_COLORS.verde.on,
          container: BRAND_COLORS.verde.on,
          fixed: "#0B3A1C",
          "fixed-variant": "#17602F",
        },

        // Error — functional, kept apart from the brand oranges so an error
        // never reads as an accent.
        error: {
          DEFAULT: "#ffb4ab",
          container: "#93000a",
        },
        "on-error": {
          DEFAULT: "#690005",
          container: "#ffdad6",
        },
      },

      // Spacing (8px base)
      spacing: {
        xs: "4px",
        sm: "12px",
        base: "8px",
        md: "24px",
        lg: "48px",
        xl: "80px",
        gutter: "16px",
        "margin-mobile": "20px",
        "margin-desktop": "64px",
      },

      // Typography
      // Realce is the display face (always uppercase — see .font-headline in
      // each app's globals.css); Overused Grotesk carries text and interface.
      // Code stays monospaced: the brand book has no rule for it.
      fontFamily: {
        headline: ["Realce", "Overused Grotesk", "sans-serif"],
        body: ["Overused Grotesk", "system-ui", "sans-serif"],
        label: ["Overused Grotesk", "system-ui", "sans-serif"],
        code: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      fontSize: {
        // Realce is a condensed display face: it needs more size than a
        // grotesk to carry the same weight, and tighter leading in caps.
        "headline-xl": [
          "64px",
          {
            lineHeight: "60px",
            letterSpacing: "-0.025em",
          },
        ],
        "headline-lg": [
          "44px",
          {
            lineHeight: "44px",
            letterSpacing: "-0.025em",
          },
        ],
        "headline-lg-mobile": [
          "38px",
          {
            lineHeight: "38px",
            letterSpacing: "-0.025em",
          },
        ],
        "body-md": [
          "16px",
          {
            lineHeight: "24px",
            fontWeight: "400",
          },
        ],
        "label-md": [
          "14px",
          {
            lineHeight: "20px",
            fontWeight: "600",
          },
        ],
        "code-sm": [
          "14px",
          {
            lineHeight: "20px",
            fontWeight: "500",
          },
        ],
      },

      // Border Radius — the brand's shapes start from a square with generously
      // rounded corners, never sharp and never a full pill.
      borderRadius: {
        sm: "0.25rem",
        DEFAULT: "0.375rem",
        md: "0.5rem",
        lg: "0.75rem",
        xl: "1rem",
        full: "9999px",
      },

      // Animations
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-20px)" },
        },
      },
      animation: {
        float: "float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
