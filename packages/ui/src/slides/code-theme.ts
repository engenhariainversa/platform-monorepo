import type { PrismTheme } from "prism-react-renderer";
import { BRAND_COLORS, THEME } from "../brand/tokens";

// Built from the brand tokens on the darkest surface. Keywords use a light
// tint of the brand blue: the blue itself is too dark to read as thin code
// glyphs on near-black. The accents (amarelo, verde, laranja) are as-is.
export const codeTheme: PrismTheme = {
  plain: { color: THEME.onSurface, backgroundColor: THEME.surfaceLowest },
  styles: [
    { types: ["comment", "prolog", "doctype", "cdata"], style: { color: THEME.outline, fontStyle: "italic" } },
    { types: ["keyword", "boolean", "important", "atrule"], style: { color: "#7FB5EC" } },
    { types: ["string", "char", "attr-value", "inserted"], style: { color: BRAND_COLORS.amarelo.hex } },
    { types: ["function", "class-name", "builtin"], style: { color: BRAND_COLORS.verde.hex } },
    { types: ["number", "constant", "symbol"], style: { color: BRAND_COLORS.laranja.hex } },
    { types: ["tag", "selector", "property", "attr-name"], style: { color: "#D3E5F8" } },
    { types: ["operator", "punctuation"], style: { color: THEME.onSurfaceVariant } },
    { types: ["deleted"], style: { color: "#ffb4ab" } },
    { types: ["variable", "parameter"], style: { color: THEME.onSurface } },
  ],
};
