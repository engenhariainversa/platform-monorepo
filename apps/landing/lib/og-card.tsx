import { BRAND_COLORS, BRAND_STRIPE, LOGO_GEOMETRY, THEME } from "@repo/ui/brand";
import { AUTHOR_NAME, OG_IMAGE_SIZE, ogTitleFontSize, type CoverInfo } from "./presentation-meta";

// Satori (next/og) takes inline styles only, so the brand tokens are read as
// values here instead of Tailwind class names.
const COLORS = {
  background: THEME.background,
  onSurface: THEME.onSurface,
  muted: THEME.onSurfaceVariant,
  azul: BRAND_COLORS.azul.hex,
  amarelo: BRAND_COLORS.amarelo.hex,
  onAmarelo: BRAND_COLORS.amarelo.on,
};

const SYMBOL = LOGO_GEOMETRY.isotipo;
const SYMBOL_WIDTH = 340;

/**
 * The 1200×630 share card: the cover's label and title on the left, the brand
 * symbol on the right, the author and domain at the bottom. Few, large
 * elements: in a chat thumbnail the card is about 300px wide, so anything
 * under ~28px here is noise there.
 */
export function OgCard({ cover }: { cover: CoverInfo }) {
  const titleSize = ogTitleFontSize(cover.title);
  // The subtitle only fits under a title of at most two lines; the title
  // always wins the space.
  const showSubtitle = cover.subtitle !== null && cover.title.length <= 24;

  return (
    <div
      style={{
        ...OG_IMAGE_SIZE,
        display: "flex",
        position: "relative",
        backgroundColor: COLORS.background,
        color: COLORS.onSurface,
        fontFamily: "Overused Grotesk",
      }}
    >
      <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 12, backgroundImage: BRAND_STRIPE }} />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 780,
          height: 630,
          padding: "72px 0 56px 64px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          {cover.label && (
            <div
              style={{
                display: "flex",
                alignSelf: "flex-start",
                marginBottom: 28,
                padding: "8px 20px",
                borderRadius: 10,
                backgroundColor: COLORS.amarelo,
                color: COLORS.onAmarelo,
                fontSize: 28,
                fontWeight: 600,
                letterSpacing: 2,
                textTransform: "uppercase",
              }}
            >
              {cover.label}
            </div>
          )}
          <div
            style={{
              display: "block",
              fontFamily: "Realce",
              fontSize: titleSize,
              lineHeight: 1,
              letterSpacing: -titleSize * 0.025,
              textTransform: "uppercase",
              lineClamp: 4,
            }}
          >
            {cover.title}
          </div>
          {showSubtitle && (
            <div
              style={{
                display: "block",
                marginTop: 24,
                fontSize: 32,
                fontWeight: 600,
                lineHeight: 1.3,
                color: COLORS.muted,
                lineClamp: 2,
              }}
            >
              {cover.subtitle}
            </div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ width: 10, height: 76, marginRight: 22, borderRadius: 3, backgroundColor: COLORS.azul }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 44, fontWeight: 600, lineHeight: 1.1 }}>{AUTHOR_NAME}</div>
            <div style={{ marginTop: 6, fontSize: 28, fontWeight: 600, color: COLORS.azul }}>
              engenhariainversa.com.br
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 420, height: 630 }}>
        <svg
          viewBox={SYMBOL.viewBox}
          width={SYMBOL_WIDTH}
          height={Math.round((SYMBOL_WIDTH * SYMBOL.height) / SYMBOL.width)}
          fill={COLORS.azul}
        >
          {SYMBOL.paths.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
      </div>
    </div>
  );
}
