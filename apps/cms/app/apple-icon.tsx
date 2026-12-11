import { ImageResponse } from "next/og";
import { BRAND_COLORS, LOGO_GEOMETRY } from "@repo/ui/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const SYMBOL = LOGO_GEOMETRY.simbolo;

/** Home-screen icon: the brand symbol in blue on the brand black, as iOS masks it to a rounded square. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: BRAND_COLORS.preto.hex,
        }}
      >
        <svg viewBox={SYMBOL.viewBox} width={112} height={112} fill={BRAND_COLORS.azul.hex}>
          {SYMBOL.paths.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
      </div>
    ),
    size,
  );
}
